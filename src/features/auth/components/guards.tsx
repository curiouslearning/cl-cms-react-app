import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router'

import { RouterLink } from '@/shared/ui/link'

import { meets, type Requirement } from '../model/permissions'
import { ServerUnavailable } from './ServerUnavailable'
import { useSession } from './session-context'

function Loading() {
  return (
    <Typography role="status" variant="body2" color="text.secondary" sx={{ p: 3 }}>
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

/** Layout route that refuses people whose role doesn't meet `requires` (FR-004). Never renders the child. */
export function RequireRole({ requires }: { readonly requires: Requirement }) {
  const { state } = useSession()
  // Pass the parent route's outlet context through, so a guarded child still receives it.
  const context: unknown = useOutletContext()
  if (state.status !== 'signed-in') return null
  if (meets(state.user.role, requires)) return <Outlet context={context} />
  return (
    <Stack component="section" sx={{ alignItems: 'flex-start', gap: 1, p: 1 }}>
      <Typography component="h1" variant="h6" sx={{ fontWeight: 600 }}>
        Not authorized
      </Typography>
      <Typography variant="body2" color="text.secondary">
        You are not authorized to view this page.
      </Typography>
      <RouterLink to="/">Back to the CMS</RouterLink>
    </Stack>
  )
}
