import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useLocation, useNavigate } from 'react-router'

import { Button } from '@/shared/ui/button'

import { reloadPage } from './reload'
import { describeRouteError, type RouteErrorInfo } from './routeError'

export type RouteErrorVariant =
  /** Inside the signed-in layout: the header and navigation stay usable. */
  | 'section'
  /** Around everything: replaces the whole page. */
  | 'page'

const CHUNK_TEXT =
  "Its code couldn't be downloaded. A newer version of the CMS may have been released, or your connection dropped. Reload the page to continue."

function heading(info: RouteErrorInfo, variant: RouteErrorVariant): string {
  switch (info.kind) {
    case 'chunk':
      return variant === 'section' ? "This section couldn't be loaded" : "The CMS couldn't be loaded"
    case 'render':
      return variant === 'section' ? 'Something went wrong while showing this section' : 'Something went wrong'
    default: {
      const exhaustive: never = info
      return exhaustive
    }
  }
}

/** Shown by `RouteErrorBoundary` (FR-004 to FR-007): explains the failure and offers a way out. */
export function RouteErrorPage({ variant, error }: { readonly variant: RouteErrorVariant; readonly error: unknown }) {
  const info = describeRouteError(error)
  const navigate = useNavigate()
  const location = useLocation()
  // A same-address navigation clears the boundary's error and renders the section again without a reload (research
  // §R3). A failed chunk can't be retried in place, because React.lazy keeps the rejected import.
  const canTryAgain = variant === 'section' && info.kind === 'render'

  const body = (
    <Box component="section" aria-labelledby="route-error-title" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1.5 }}>
      <Typography component="h1" variant="h6" id="route-error-title" sx={{ fontWeight: 600 }}>
        {heading(info, variant)}
      </Typography>
      <Typography role="alert" variant="body2" color="textSecondary">
        {info.kind === 'chunk' ? CHUNK_TEXT : info.message}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {canTryAgain ? (
          <Button
            onClick={() => void navigate(`${location.pathname}${location.search}${location.hash}`, { replace: true })}
          >
            Try again
          </Button>
        ) : null}
        <Button variant={canTryAgain ? 'outline' : 'default'} onClick={() => reloadPage()}>
          Reload page
        </Button>
      </Box>
    </Box>
  )

  if (variant === 'section') return body
  return (
    <Box component="main" sx={{ display: 'flex', flexDirection: 'column', mx: 'auto', maxWidth: 512, gap: 2, px: 3, py: 8 }}>
      <Typography variant="body2" color="textSecondary" sx={{ fontWeight: 600 }}>
        Curious Learning · Content Management
      </Typography>
      {body}
    </Box>
  )
}
