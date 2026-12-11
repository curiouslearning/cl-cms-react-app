import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, type ReactNode } from 'react'

import { errorMessage, isNotFound } from '@/shared/api'
import { LoadFailure } from '@/shared/ui/load-failure'
import { Muted } from '@/shared/ui/layout'

/** The picked node's heading (the panel's `h2`) with a line under it. */
export function DetailHeading({ title, children }: { readonly title: string; readonly children?: ReactNode }) {
  return (
    <Stack sx={{ gap: 0.5, mb: 2 }}>
      <Typography component="h2" variant="h2">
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

/** A detail that failed: "not in the library" for a 404, else the reason and "Try again". */
export function DetailFailure({ error, notFound, onRetry }: { readonly error: unknown; readonly notFound: string; readonly onRetry: () => void }) {
  if (isNotFound(error)) return <Muted>{notFound}</Muted>
  return <LoadFailure message={`Couldn't load the details: ${errorMessage(error)}`} onRetry={onRetry} retryLabel="Try again: load the details" />
}
