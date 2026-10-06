import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useLocation, useNavigate, useRouteError } from 'react-router'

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

/** The router's `errorElement` (FR-004 to FR-007): explains the failure and offers a way out. */
export function RouteErrorPage({ variant }: { readonly variant: RouteErrorVariant }) {
  const info = describeRouteError(useRouteError())
  const navigate = useNavigate()
  const location = useLocation()
  // A same-address navigation clears the router's error and renders the section again without a reload (research
  // §R3). A failed chunk can't be retried in place, because React.lazy keeps the rejected import.
  const canTryAgain = variant === 'section' && info.kind === 'render'

  const body = (
    <Stack component="section" aria-labelledby="route-error-title" sx={{ alignItems: 'flex-start', gap: 1.5 }}>
      <Typography component="h1" variant="h6" id="route-error-title" sx={{ fontWeight: 600 }}>
        {heading(info, variant)}
      </Typography>
      <Typography role="alert" variant="body2" color="text.secondary">
        {info.kind === 'chunk' ? CHUNK_TEXT : info.message}
      </Typography>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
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
      </Stack>
    </Stack>
  )

  if (variant === 'section') return body
  return (
    <Stack component="main" sx={{ mx: 'auto', maxWidth: 512, gap: 2, px: 3, py: 8 }}>
      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
        Curious Reader · Content CMS
      </Typography>
      {body}
    </Stack>
  )
}
