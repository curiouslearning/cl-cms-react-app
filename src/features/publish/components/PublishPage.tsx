import Stack from '@mui/material/Stack'
import { useState } from 'react'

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
import { PublishResult, type PublishOutcome } from './PublishResult'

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

  const publish = async () => {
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
      // D4: the answer is the new live revision; nothing runs any more.
      status.setData(() => ({ live: revision, running: null }))
    } catch (error) {
      setOutcome({ kind: 'failed', view: describeFailure(readPublishError(error)) })
      // D4: show what is live and running now.
      status.reload()
    } finally {
      setPublishing(false)
    }
  }

  const ready = status.status === 'ready' ? status.data : null
  const editor = canEdit(user.role)
  const action =
    editor && ready ? (
      <Button disabled={publishing || ready.running !== null} onClick={() => void publish()}>
        {publishing ? 'Publishing…' : 'Publish'}
      </Button>
    ) : null

  return (
    <>
      <PageHeader title="Publish" description="What app users get now, and publishing the current content to them." />
      <Stack sx={{ gap: 2 }}>
        {outcome ? <PublishResult outcome={outcome} /> : null}
        <SectionCard title="Live revision" action={action} sx={{ mb: 0 }}>
          {status.status === 'loading' ? <LoadState /> : null}
          {status.status === 'error' ? <LoadFailure message={errorMessage(status.error)} onRetry={status.reload} /> : null}
          {ready ? <LiveRevision status={ready} onCheckAgain={status.reload} /> : null}
        </SectionCard>
      </Stack>
    </>
  )
}
