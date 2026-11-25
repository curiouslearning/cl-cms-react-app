import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'

import { LiveRevision } from './LiveRevision'

/**
 * The v2 Publish page (spec 021, CLT-211): the live revision and the running publish for everyone signed in, and a
 * Publish button for editors. Replaces the CMS/PUBLIC delivery detail (AC8); preview, history and rollback come later
 * (CLT-222).
 */
export function PublishPage() {
  const api = useApi()
  const user = useCurrentUser()
  const status = useAsync(() => api.revisions.live(), [api])

  const ready = status.status === 'ready' ? status.data : null
  const action = canEdit(user.role) && ready ? <Button disabled={ready.running !== null}>Publish</Button> : null

  return (
    <>
      <PageHeader title="Publish" description="What app users get now, and publishing the current content to them." />
      <SectionCard title="Live revision" action={action}>
        {status.status === 'loading' ? <LoadState /> : null}
        {status.status === 'error' ? <LoadFailure message={errorMessage(status.error)} onRetry={status.reload} /> : null}
        {ready ? <LiveRevision status={ready} onCheckAgain={status.reload} /> : null}
      </SectionCard>
    </>
  )
}
