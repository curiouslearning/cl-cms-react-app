import { Button } from '@/shared/ui/button'

import { useSession } from './session-context'

/**
 * Shown instead of the sign-in screen when the session could not be checked (FR-001, FR-002): the person may well be
 * signed in, so sending them to sign in would mislead them.
 */
export function ServerUnavailable() {
  const { state, retry } = useSession()
  if (state.status !== 'unavailable') return null
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-16 text-center">
      <h1 className="text-xl font-semibold">Can't reach the CMS server</h1>
      <p role="alert" className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border px-4 py-3 text-sm">
        {state.message}
      </p>
      <p className="text-muted-foreground text-sm">
        The CMS can't tell whether you're signed in until it reaches the server. Check your connection, then try again.
      </p>
      <Button onClick={retry} aria-disabled={state.retrying || undefined}>
        Retry
      </Button>
      <p role="status" className="text-muted-foreground min-h-5 text-sm">
        {state.retrying ? 'Checking again…' : ''}
      </p>
    </main>
  )
}
