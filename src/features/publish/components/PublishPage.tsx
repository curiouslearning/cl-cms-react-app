import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useEffect, useId, useRef, useState } from 'react'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi } from '@/shared/api'
import type { RevisionListItem } from '@/shared/api'
import { readPublishError, readRollbackError } from '@/shared/api/revisionErrors'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Muted } from '@/shared/ui/layout'
import { SectionCard } from '@/shared/ui/section-card'

import { liveCountsText } from '../model/previewWords'
import { describeFailure } from '../model/publishOutcome'
import {
  changedMeanwhile,
  describeRollbackFailure,
  laterAttempt,
  laterAttemptHint,
  laterAttemptReason,
  notChecked,
  rollbackDescription,
  type RollbackFailureView,
} from '../model/rollbackOutcome'
import { LiveRevision } from './LiveRevision'
import { PublishFailure, PublishSuccess, type PublishOutcome } from './PublishResult'
import { RevisionHistory } from './RevisionHistory'
import { RevisionPreview } from './RevisionPreview'
import { RollbackBanner } from './RollbackBanner'
import { RollbackFailure, RollbackSuccess, type RollbackOutcome } from './RollbackResult'
import { useRevisionHistory } from './useRevisionHistory'

/**
 * The v2 Publish page (spec 021, CLT-211): the live revision and the running publish for everyone signed in, and a
 * Publish button for editors. Replaces the CMS/PUBLIC delivery detail (AC8). Spec 025 (CLT-222) adds the preview,
 * which drives Publish ("Nothing to publish", the confirm's counts), the rollback banner and the history with "Roll back
 * to this" for editors. One action (publish or rollback) at a time.
 */
export function PublishPage() {
  const api = useApi()
  const user = useCurrentUser()
  const confirm = useConfirm()
  const status = useAsync(() => api.revisions.live(), [api])
  const preview = useAsync(() => api.revisions.preview(), [api])
  const history = useRevisionHistory(api)
  const nothingId = useId()
  const laterAttemptId = useId()
  const [publishing, setPublishing] = useState(false)
  const [rollingBack, setRollingBack] = useState(false)
  // Git Issue 182: reading what is live before a rollback asks.
  const [checking, setChecking] = useState(false)
  // Until the page's own last action shows in the history, a rollback would take it for someone else's.
  const [settling, setSettling] = useState(false)
  const [outcome, setOutcome] = useState<PublishOutcome | RollbackOutcome | null>(null)
  // Buttons are `aria-disabled` while busy (they keep focus, T013), so this guard is what stops a second action.
  const inFlight = useRef(false)
  // The confirmation belongs to the app, not to this page: it must not open once the editor left (Git Issue 182).
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const titleRef = useRef<HTMLHeadingElement>(null)
  const focusTitleAfterCheck = useRef(false)

  const ready = status.status === 'ready' ? status.data : null
  const liveNumber = ready?.live?.number ?? null
  const runningNumber = ready?.running?.number ?? null
  const attemptedSince = laterAttempt(history.items, liveNumber)
  const previewed = preview.status === 'ready' ? preview.data : null
  // Spec 025 AC2: with nothing to publish the button stays focusable but does nothing (I2).
  const nothingToPublish = previewed !== null && !previewed.anythingToPublish
  // Spec 025: one action at a time, and none while a publish runs.
  const acting = publishing || checking || rollingBack || ready === null || ready.running !== null
  const busy = acting || nothingToPublish
  const rollbackWaits = acting || settling

  // "Check again" unmounts itself when the running publish is over: move focus to the card's heading (T013).
  useEffect(() => {
    if (!focusTitleAfterCheck.current || ready === null) return
    focusTitleAfterCheck.current = false
    if (ready.running === null) titleRef.current?.focus()
  }, [ready])

  // Git Issue 182: a refusal's reload can fail and take the pressed button away: the focus then goes to the heading too.
  const refusedButton = useRef<Element | null>(null)
  useEffect(() => {
    if (refusedButton.current === null || refusedButton.current.isConnected) return
    refusedButton.current = null
    if (document.activeElement === document.body) titleRef.current?.focus()
  })

  const checkAgain = () => {
    focusTitleAfterCheck.current = true
    status.reload()
    // Git Issue 182: the attempt's row says whether it is still running, and decides the live revision's button.
    history.reload()
  }

  const publish = async () => {
    if (busy || inFlight.current) return
    inFlight.current = true
    try {
      await confirmAndPublish()
    } finally {
      inFlight.current = false
    }
  }

  /** Reads everything an action changes (spec 021 D4, spec 025 I11). */
  const readAgain = async () => {
    setSettling(true)
    preview.reload()
    await Promise.all([status.reload(), history.reload()])
    setSettling(false)
  }

  const rollback = async (target: RevisionListItem) => {
    if (rollbackWaits || inFlight.current) return
    inFlight.current = true
    try {
      await confirmAndRollBack(target)
    } finally {
      inFlight.current = false
    }
  }

  /** Git Issue 182: reads again what the rollback is decided on; says why not to ask, or null when nothing changed. */
  const checkBeforeRollback = async (): Promise<RollbackFailureView | null> => {
    try {
      const [now, newest] = await Promise.all([api.revisions.live(), api.revisions.list({ limit: 1, offset: 0 })])
      return changedMeanwhile(
        { live: liveNumber, newest: history.items[0]?.number ?? null },
        { live: now.live?.number ?? null, newest: newest.items[0]?.number ?? null },
      )
    } catch (error) {
      return notChecked(errorMessage(error))
    }
  }

  const confirmAndRollBack = async (target: RevisionListItem) => {
    // Before the read: the same refusal twice is a new message, and none stays behind the confirmation.
    setOutcome(null)
    refusedButton.current = null
    setChecking(true)
    const refusal = await checkBeforeRollback()
    setChecking(false)
    if (!mounted.current) return
    if (refusal !== null) {
      refusedButton.current = document.activeElement
      setOutcome({ kind: 'rollback-failed', view: refusal })
      void readAgain()
      return
    }
    const confirmed = await confirm({
      title: `Roll back to revision ${String(target.number)}?`,
      description: rollbackDescription(target, target.number === liveNumber ? attemptedSince : null),
      confirmLabel: 'Roll back',
    })
    if (!confirmed) return
    setRollingBack(true)
    try {
      const revision = await api.revisions.rollback(target.number)
      setOutcome({ kind: 'rolled-back', revision })
      status.setData(() => ({ live: revision, running: null }))
    } catch (error) {
      setOutcome({ kind: 'rollback-failed', view: describeRollbackFailure(readRollbackError(error), target.number) })
    } finally {
      void readAgain()
      setRollingBack(false)
    }
  }

  const confirmAndPublish = async () => {
    const confirmed = await confirm({
      title: 'Publish to app users?',
      // Spec 025 AC3: the preview's counts; without a preview, spec 021's sentence (I3).
      description: `${previewed ? liveCountsText(previewed.summary) : 'App users get the current content of every Active language.'} It takes a few seconds.`,
      confirmLabel: 'Publish',
    })
    if (!confirmed) return
    setPublishing(true)
    setOutcome(null)
    try {
      const revision = await api.revisions.publish()
      setOutcome({ kind: 'published', revision })
      // D4: the answer is the new live revision; nothing runs any more. Reading the status again (below) also drops a
      // read still out from before this publish (a refused one's), which would bring the old revision back (T014).
      status.setData(() => ({ live: revision, running: null }))
    } catch (error) {
      setOutcome({ kind: 'failed', view: describeFailure(readPublishError(error)) })
    } finally {
      // D4, spec 025 I11: what is live and running, what a publish would change, and the history are different now,
      // whatever happened.
      void readAgain()
      setPublishing(false)
    }
  }

  const editor = canEdit(user.role)
  // Spec 025 AC5, I5: older published revisions, for editors. Git Issue 182: the live one too, with the reason, once
  // something was attempted after it. The button keeps its place when the reason goes, so it keeps the focus.
  const rollbackAction = (revision: RevisionListItem) => {
    if (!editor || revision.state !== 'published' || liveNumber === null) return null
    const reasonFor = revision.number === liveNumber ? attemptedSince : null
    if (revision.number === liveNumber && reasonFor === null) return null
    return (
      <Stack sx={{ alignItems: 'flex-start', gap: 0.5, maxWidth: '45ch' }}>
        {reasonFor !== null ? <Muted id={laterAttemptId}>{laterAttemptReason(reasonFor, runningNumber)}</Muted> : null}
        <Button
          variant="outline"
          size="sm"
          aria-label={`Roll back to this: revision ${String(revision.number)}`}
          aria-describedby={reasonFor !== null ? laterAttemptId : undefined}
          aria-disabled={rollbackWaits || undefined}
          onClick={() => void rollback(revision)}
        >
          Roll back to this
        </Button>
      </Stack>
    )
  }
  const action =
    editor && ready ? (
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        {nothingToPublish ? <Muted id={nothingId}>Nothing to publish</Muted> : null}
        <Button aria-disabled={busy || undefined} aria-describedby={nothingToPublish ? nothingId : undefined} onClick={() => void publish()}>
          {publishing ? 'Publishing…' : 'Publish'}
        </Button>
      </Stack>
    ) : null

  return (
    <>
      <PageHeader title="Publish" description="What app users get now, and publishing the current content to them." />
      {/* Always mounted, so screen readers announce the success written into it (T013). */}
      <Box role="status" aria-label="Publish result">
        {outcome?.kind === 'published' ? <PublishSuccess revision={outcome.revision} /> : null}
        {outcome?.kind === 'rolled-back' ? <RollbackSuccess revision={outcome.revision} /> : null}
      </Box>
      {outcome?.kind === 'failed' ? <PublishFailure view={outcome.view} /> : null}
      {outcome?.kind === 'rollback-failed' ? <RollbackFailure view={outcome.view} /> : null}
      {ready?.live && ready.live.rollbackOf !== null ? <RollbackBanner rollbackOf={ready.live.rollbackOf} /> : null}
      <SectionCard title="Live revision" action={action} titleRef={titleRef} titleTabIndex={-1}>
        {status.status === 'loading' ? <LoadState /> : null}
        {status.status === 'error' ? <LoadFailure message={errorMessage(status.error)} onRetry={status.reload} /> : null}
        {ready ? <LiveRevision status={ready} onCheckAgain={checkAgain} /> : null}
        {editor && liveNumber !== null && attemptedSince !== null && !history.items.some((r) => r.number === liveNumber) ? (
          <Muted>{laterAttemptHint(attemptedSince, liveNumber, runningNumber)}</Muted>
        ) : null}
      </SectionCard>
      <SectionCard
        title="Preview"
        sx={{ mt: 2 }}
        // T019: the CMS content can change while the page is open; the preview is read again on request.
        action={
          preview.status === 'error' ? null : (
            <Button variant="outline" size="sm" onClick={preview.reload}>
              Refresh preview
            </Button>
          )
        }
      >
        {preview.status === 'loading' ? <LoadState /> : null}
        {preview.status === 'error' ? <LoadFailure message={errorMessage(preview.error)} onRetry={preview.reload} /> : null}
        {previewed ? <RevisionPreview preview={previewed} /> : null}
      </SectionCard>
      <SectionCard title="History" sx={{ mt: 2 }}>
        {history.first.status === 'loading' ? <LoadState /> : null}
        {history.first.status === 'error' ? <LoadFailure message={errorMessage(history.first.error)} onRetry={history.first.reload} /> : null}
        {history.first.status === 'ready' ? <RevisionHistory history={history} liveNumber={liveNumber} actionFor={rollbackAction} /> : null}
      </SectionCard>
    </>
  )
}
