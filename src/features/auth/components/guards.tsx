import { Navigate, Outlet, useLocation } from 'react-router'

import { isReviewer } from '@/shared/api'
import { PageLoadState } from '@/shared/ui/page'

import { ServerUnavailable } from './ServerUnavailable'
import { useSession } from './session-context'


/** Layout route: renders its children only with a session; otherwise sends the person to sign in. */
export function RequireSession() {
  const { state } = useSession()
  const location = useLocation()
  switch (state.status) {
    case 'loading':
      return <PageLoadState />
    case 'signed-out':
      // After a deliberate sign-out the next person starts afresh; otherwise remember the page, and whose it was
      // when a session expired (spec 005, D-1).
      if (state.endedOnPurpose) return <Navigate to="/sign-in" replace />
      return (
        <Navigate
          to="/sign-in"
          replace
          state={{ from: `${location.pathname}${location.search}`, for: state.expiredUser }}
        />
      )
    case 'signed-in':
      return <Outlet />
    case 'unavailable':
      return <ServerUnavailable />
    default: {
      const exhaustive: never = state
      return exhaustive
    }
  }
}

/**
 * Layout route for one audience (Git Issue 61, R-59): reviewers have `/review` and nothing else, staff everything else.
 * Anyone at the other's address goes to their own start. The API refuses each the other's data whatever the page shows.
 */
export function RequireAudience({ audience }: { readonly audience: 'staff' | 'reviewer' }) {
  const { state } = useSession()
  if (state.status !== 'signed-in') return null
  if (isReviewer(state.user.role) === (audience === 'reviewer')) return <Outlet />
  return <Navigate to={audience === 'reviewer' ? '/' : '/review'} replace />
}

/**
 * Where to go after signing in: the page `RequireSession` redirected from, if any, unless it belonged to someone
 * else's expired session (spec 005, D-1).
 */
function returnPath(state: unknown, email: string): string {
  if (typeof state !== 'object' || state === null || !('from' in state) || typeof state.from !== 'string') return '/'
  if ('for' in state && typeof state.for === 'string' && state.for !== email) return '/'
  return state.from
}

/** Layout route for `/sign-in`: a signed-in person goes on to the page they asked for, or the CMS home. */
export function RedirectIfSignedIn() {
  const { state } = useSession()
  const location = useLocation()
  if (state.status === 'loading') return <PageLoadState />
  if (state.status === 'unavailable') return <ServerUnavailable />
  if (state.status === 'signed-in') return <Navigate to={returnPath(location.state, state.user.email)} replace />
  return <Outlet />
}
