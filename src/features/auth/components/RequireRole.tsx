import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Outlet, useOutletContext } from 'react-router'

import { RouterLink } from '@/shared/ui/link'

import { meets, type Requirement } from '../model/permissions'
import { useSession } from './session-context'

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
      <Typography variant="body2" color="textSecondary">
        You are not authorized to view this page.
      </Typography>
      <RouterLink to="/">Back to the CMS</RouterLink>
    </Stack>
  )
}
