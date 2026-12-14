import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useTheme } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useContext, useEffect, useId, useRef, type ReactNode } from 'react'

import { ApiError, errorMessage } from '@/shared/api'
import { LoadFailure } from '@/shared/ui/load-failure'
import { Muted } from '@/shared/ui/layout'

import { PendingPickContext } from './pickCount'

/**
 * The picked node's heading (the panel's `h2`) with a line under it. The first heading mounted after a pick in the
 * tree takes focus; a heading already on screen when the pick happens (the previous node's) does not.
 */
export function DetailHeading({ title, children }: { readonly title: string; readonly children?: ReactNode }) {
  const pending = useContext(PendingPickContext)
  const heading = useRef<HTMLHeadingElement>(null)
  // Below `lg` the details sit under the tree (the page's layout), out of sight after a pick: bring them into view.
  const stacked = useMediaQuery(useTheme().breakpoints.down('lg'), { noSsr: true })
  const first = useRef({ pending, stacked })
  // On mount only: a later change of layout or a new pick does not move focus to this heading.
  useEffect(() => {
    if (!first.current.pending.take()) return
    heading.current?.focus({ preventScroll: true })
    if (first.current.stacked) heading.current?.scrollIntoView({ block: 'start' })
  }, [])
  return (
    <Stack sx={{ gap: 0.5, mb: 2 }}>
      <Typography ref={heading} tabIndex={-1} component="h2" variant="h2">
        {title}
      </Typography>
      {children}
    </Stack>
  )
}

/** A part of the detail: a `<section>` named by its `h3`. */
export function Part({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  const id = useId()
  return (
    <Box component="section" aria-labelledby={id} sx={{ mb: 2.5 }}>
      <Typography id={id} component="h3" variant="h3" sx={{ mb: 1 }}>
        {title}
      </Typography>
      {children}
    </Box>
  )
}

/** Label and value pairs. */
export function Facts({ facts }: { readonly facts: readonly (readonly [label: string, value: ReactNode])[] }) {
  return (
    <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'max-content minmax(0, 1fr)', columnGap: 2, rowGap: 0.5, m: 0 }}>
      {facts.map(([label, value]) => (
        <Box key={label} sx={{ display: 'contents' }}>
          <Box component="dt" sx={{ typography: 'body2', color: 'text.secondary' }}>
            {label}
          </Box>
          <Box component="dd" sx={{ typography: 'body2', m: 0, minWidth: 0 }}>
            {value}
          </Box>
        </Box>
      ))}
    </Box>
  )
}

/**
 * Whether the pick in the address names nothing: a 404, or the API's 400 for a slug or code that isn't a valid one (a
 * GET has no body, so its 400 is about the address). Retrying either can't succeed. As `isMissing` in the apps feature.
 */
const isMissing = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.status === 400)

/** A detail that failed: "not in the library" when the pick names nothing (404 or 400), else the reason and "Try again". */
export function DetailFailure({ error, notFound, onRetry }: { readonly error: unknown; readonly notFound: string; readonly onRetry: () => void }) {
  const pending = useContext(PendingPickContext)
  // A pick that ends here answers with this, not a heading: focus stays on the picked link.
  useEffect(() => {
    pending.take()
  }, [pending])
  if (isMissing(error)) return <Muted>{notFound}</Muted>
  return <LoadFailure message={`Couldn't load the details: ${errorMessage(error)}`} onRetry={onRetry} retryLabel="Try again: load the details" />
}
