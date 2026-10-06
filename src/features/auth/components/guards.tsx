import Typography from '@mui/material/Typography'
import { Navigate, Outlet, useLocation } from 'react-router'

import { ServerUnavailable } from './ServerUnavailable'
import { useSession } from './session-context'

function Loading() {
  return (
    <Typography role="status" variant="body2" color="textSecondary" sx={{ p: 3 }}>
      Loading…
    </Typography>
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
  if (state.status === 'loading') return <Loading />
  if (state.status === 'unavailable') return <ServerUnavailable />
  if (state.status === 'signed-in') return <Navigate to={returnPath(location.state, state.user.email)} replace />
  return <Outlet />
}
