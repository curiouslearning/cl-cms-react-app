import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useEffect, useId, useRef, useState } from 'react'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi } from '@/shared/api'
import { readPublishError } from '@/shared/api/revisionErrors'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Muted } from '@/shared/ui/layout'
import { SectionCard } from '@/shared/ui/section-card'

import { liveCountsText } from '../model/previewWords'
import { describeFailure } from '../model/publishOutcome'
import { LiveRevision } from './LiveRevision'
import { PublishFailure, PublishSuccess, type PublishOutcome } from './PublishResult'
import { RevisionHistory } from './RevisionHistory'
import { RevisionPreview } from './RevisionPreview'
import { RollbackBanner } from './RollbackBanner'
import { useRevisionHistory } from './useRevisionHistory'

/**
 * The v2 Publish page (spec 021, CLT-211): the live revision and the running publish for everyone signed in, and a
 * Publish button for editors. Replaces the CMS/PUBLIC delivery detail (AC8). Spec 025 (CLT-222) adds the preview,
 * which drives Publish ("Nothing to publish", the confirm's counts).
 */
export function PublishPage() {
  const api = useApi()
  const user = useCurrentUser()
  const confirm = useConfirm()
  const status = useAsync(() => api.revisions.live(), [api])
  const preview = useAsync(() => api.revisions.preview(), [api])
  const history = useRevisionHistory(api)
  const nothingId = useId()
  const [publishing, setPublishing] = useState(false)
  const [outcome, setOutcome] = useState<PublishOutcome | null>(null)
  // The button is `aria-disabled` while busy (it keeps focus, T013), so this guard is what stops a second publish.
  const inFlight = useRef(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const focusTitleAfterCheck = useRef(false)

  const ready = status.status === 'ready' ? status.data : null
  const previewed = preview.status === 'ready' ? preview.data : null
  // Spec 025 AC2: with nothing to publish the button stays focusable but does nothing (I2).
  const nothingToPublish = previewed !== null && !previewed.anythingToPublish
  const busy = publishing || ready === null || ready.running !== null || nothingToPublish

  // "Check again" unmounts itself when the running publish is over: move focus to the card's heading (T013).
  useEffect(() => {
    if (!focusTitleAfterCheck.current || ready === null) return
    focusTitleAfterCheck.current = false
    if (ready.running === null) titleRef.current?.focus()
  }, [ready])

  const checkAgain = () => {
    focusTitleAfterCheck.current = true
    status.reload()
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
      // D4: the answer is the new live revision; nothing runs any more. Reading the status again also drops a read
      // still out from before this publish (a refused one's), which would otherwise bring the old revision back (T014).
      status.setData(() => ({ live: revision, running: null }))
      status.reload()
    } catch (error) {
      setOutcome({ kind: 'failed', view: describeFailure(readPublishError(error)) })
      // D4: show what is live and running now.
      status.reload()
    } finally {
      // Spec 025 I11: what a publish would change, and the history, are different now, whatever happened.
      preview.reload()
      history.first.reload()
      setPublishing(false)
    }
  }

  const editor = canEdit(user.role)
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
      </Box>
      {outcome?.kind === 'failed' ? <PublishFailure view={outcome.view} /> : null}
      {ready?.live && ready.live.rollbackOf !== null ? <RollbackBanner rollbackOf={ready.live.rollbackOf} /> : null}
      <SectionCard title="Live revision" action={action} titleRef={titleRef} titleTabIndex={-1}>
        {status.status === 'loading' ? <LoadState /> : null}
        {status.status === 'error' ? <LoadFailure message={errorMessage(status.error)} onRetry={status.reload} /> : null}
        {ready ? <LiveRevision status={ready} onCheckAgain={checkAgain} /> : null}
      </SectionCard>
      <SectionCard title="Preview" sx={{ mt: 2 }}>
        {preview.status === 'loading' ? <LoadState /> : null}
        {preview.status === 'error' ? <LoadFailure message={errorMessage(preview.error)} onRetry={preview.reload} /> : null}
        {previewed ? <RevisionPreview preview={previewed} /> : null}
      </SectionCard>
      <SectionCard title="History" sx={{ mt: 2 }}>
        {history.first.status === 'loading' ? <LoadState /> : null}
        {history.first.status === 'error' ? <LoadFailure message={errorMessage(history.first.error)} onRetry={history.first.reload} /> : null}
        {history.first.status === 'ready' ? <RevisionHistory history={history} liveNumber={ready?.live?.number ?? null} actionFor={() => null} /> : null}
      </SectionCard>
    </>
  )
}
