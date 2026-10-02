import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router'

import { meets, type Requirement } from '../model/permissions'
import { useSession } from './session-context'

function Loading() {
  return (
    <p role="status" className="text-muted-foreground p-6 text-sm">
      Loading…
    </p>
  )
}

/** Layout route: renders its children only with a session; otherwise sends the person to sign in. */
export function RequireSession() {
  const { state } = useSession()
  const location = useLocation()
  switch (state.status) {
    case 'loading':
      return <Loading />
    case 'signed-out':
      return <Navigate to="/sign-in" replace state={{ from: `${location.pathname}${location.search}` }} />
    case 'signed-in':
      return <Outlet />
    case 'unavailable':
      return <SessionUnavailable message={state.message} />
    default: {
      const exhaustive: never = state
      return exhaustive
    }
  }
}

/** Interim view of an unavailable session; T004 replaces it with the full screen. */
function SessionUnavailable({ message }: { readonly message: string }) {
  return (
    <p role="alert" className="text-destructive p-6 text-sm">
      {message}
    </p>
  )
}

/** Where to go after signing in: the page `RequireSession` redirected from, if any. */
function returnPath(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'from' in state && typeof state.from === 'string') {
    return state.from
  }
  return '/'
}

/** Layout route for `/sign-in`: a signed-in person goes on to the page they asked for, or the CMS home. */
export function RedirectIfSignedIn() {
  const { state } = useSession()
  const location = useLocation()
  if (state.status === 'loading') return <Loading />
  if (state.status === 'unavailable') return <SessionUnavailable message={state.message} />
  if (state.status === 'signed-in') return <Navigate to={returnPath(location.state)} replace />
  return <Outlet />
}

/** Layout route that refuses people whose role doesn't meet `requires` (FR-004). Never renders the child. */
export function RequireRole({ requires }: { readonly requires: Requirement }) {
  const { state } = useSession()
  // Pass the parent route's outlet context through, so a guarded child still receives it.
  const context: unknown = useOutletContext()
  if (state.status !== 'signed-in') return null
  if (meets(state.user.role, requires)) return <Outlet context={context} />
  return (
    <section className="flex flex-col items-start gap-2 p-2">
      <h1 className="text-lg font-semibold">Not authorized</h1>
      <p className="text-muted-foreground text-sm">You are not authorized to view this page.</p>
      <Link to="/" className="text-primary text-sm underline underline-offset-4">
        Back to the CMS
      </Link>
    </section>
  )
}
