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
      return <Navigate to="/sign-in" replace state={{ from: `${location.pathname}${location.search}` }} />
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
  if (state.status === 'unavailable') return <ServerUnavailable />
  if (state.status === 'signed-in') return <Navigate to={returnPath(location.state)} replace />
  return <Outlet />
}
