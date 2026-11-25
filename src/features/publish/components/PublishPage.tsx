import Box from '@mui/material/Box'
import { useEffect, useRef, useState } from 'react'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi } from '@/shared/api'
import { readPublishError } from '@/shared/api/revisionErrors'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'

import { describeFailure } from '../model/publishOutcome'
import { LiveRevision } from './LiveRevision'
import { PublishFailure, PublishSuccess, type PublishOutcome } from './PublishResult'

/**
 * The v2 Publish page (spec 021, CLT-211): the live revision and the running publish for everyone signed in, and a
 * Publish button for editors. Replaces the CMS/PUBLIC delivery detail (AC8); preview, history and rollback come later
 * (CLT-222).
 */
export function PublishPage() {
  const api = useApi()
  const user = useCurrentUser()
  const confirm = useConfirm()
  const status = useAsync(() => api.revisions.live(), [api])
  const [publishing, setPublishing] = useState(false)
  const [outcome, setOutcome] = useState<PublishOutcome | null>(null)
  // The button is `aria-disabled` while busy (it keeps focus, T013), so this guard is what stops a second publish.
  const inFlight = useRef(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const focusTitleAfterCheck = useRef(false)

  const ready = status.status === 'ready' ? status.data : null
  const busy = publishing || ready === null || ready.running !== null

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
      description: 'App users get the current content of every Active language. It takes a few seconds.',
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
      setPublishing(false)
    }
  }

  const editor = canEdit(user.role)
  const action =
    editor && ready ? (
      <Button aria-disabled={busy || undefined} onClick={() => void publish()}>
        {publishing ? 'Publishing…' : 'Publish'}
      </Button>
    ) : null

  return (
    <>
      <PageHeader title="Publish" description="What app users get now, and publishing the current content to them." />
      {/* Always mounted, so screen readers announce the success written into it (T013). */}
      <Box role="status" aria-label="Publish result">
        {outcome?.kind === 'published' ? <PublishSuccess revision={outcome.revision} /> : null}
      </Box>
      {outcome?.kind === 'failed' ? <PublishFailure view={outcome.view} /> : null}
      <SectionCard title="Live revision" action={action} titleRef={titleRef} titleTabIndex={-1}>
        {status.status === 'loading' ? <LoadState /> : null}
        {status.status === 'error' ? <LoadFailure message={errorMessage(status.error)} onRetry={status.reload} /> : null}
        {ready ? <LiveRevision status={ready} onCheckAgain={checkAgain} /> : null}
      </SectionCard>
    </>
  )
}
