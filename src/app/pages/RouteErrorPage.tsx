import Box from '@mui/material/Box'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { Button } from '@/shared/ui/button'

import { theme } from '../theme'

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
  const tryAgain = canTryAgain
    ? () => void navigate(`${location.pathname}${location.search}${location.hash}`, { replace: true })
    : null
  const body = <ErrorPanel info={info} variant={variant} onTryAgain={tryAgain} />
  return variant === 'section' ? body : <FullPage>{body}</FullPage>
}

const STARTUP_HEADING = "The CMS couldn't be loaded"

/**
 * Spec 077 (US1): the data layer failed to load before anything rendered, so there is no router and no theme yet.
 * Replaces "Loading the CMS…" with the full-page message; a reload is the only fix for a failed download. Focus goes to
 * its heading and the tab is named after it, as nothing else on the page can take focus or say what happened.
 */
export function StartupFailure({ error }: { readonly error: unknown }) {
  useEffect(() => {
    document.title = `${STARTUP_HEADING} · Curious Learning · Content Management`
  }, [])
  return (
    // noSsr: the stored light/dark choice is applied on the first render, as in `App` (spec 112).
    <ThemeProvider theme={theme} noSsr>
      <CssBaseline enableColorScheme />
      <FullPage>
        {/* At start-up every failure means the CMS as a whole couldn't be loaded. */}
        <ErrorPanel info={describeRouteError(error)} variant="page" heading={STARTUP_HEADING} onTryAgain={null} focusHeading />
      </FullPage>
    </ThemeProvider>
  )
}

function ErrorPanel({
  info,
  variant,
  heading: title = heading(info, variant),
  onTryAgain,
  focusHeading = false,
}: {
  readonly info: RouteErrorInfo
  readonly variant: RouteErrorVariant
  readonly heading?: string
  readonly onTryAgain: (() => void) | null
  /** Moves focus to the heading on mount. */
  readonly focusHeading?: boolean
}) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (focusHeading) headingRef.current?.focus()
  }, [focusHeading])
  return (
    <Box component="section" aria-labelledby="route-error-title" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1.5 }}>
      <Typography ref={headingRef} tabIndex={focusHeading ? -1 : undefined} component="h1" variant="h6" id="route-error-title" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      <Typography role="alert" variant="body2" color="textSecondary">
        {info.kind === 'chunk' ? CHUNK_TEXT : info.message}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {onTryAgain ? <Button onClick={onTryAgain}>Try again</Button> : null}
        <Button variant={onTryAgain ? 'outline' : 'default'} onClick={() => reloadPage()}>
          Reload page
        </Button>
      </Box>
    </Box>
  )
}

function FullPage({ children }: { readonly children: ReactNode }) {
  return (
    <Box component="main" sx={{ display: 'flex', flexDirection: 'column', mx: 'auto', maxWidth: 512, gap: 2, px: 3, py: 8 }}>
      <Typography variant="body2" color="textSecondary" sx={{ fontWeight: 600 }}>
        Curious Learning · Content Management
      </Typography>
      {children}
    </Box>
  )
}
