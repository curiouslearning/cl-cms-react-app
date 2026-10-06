import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

/** Page heading used by every section. */
export function PageHeader({ title, children }: { readonly title: string; readonly children?: ReactNode }) {
  return (
    <Stack direction="row" sx={{ mb: 2, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      {children}
    </Stack>
  )
}

/** "Loading…" / error placeholder for a section's data. */
export function LoadState({ error }: { readonly error?: string | undefined }) {
  if (error !== undefined) {
    return (
      <Typography role="alert" variant="body2" color="error">
        {error}
      </Typography>
    )
  }
  return (
    <Typography role="status" variant="body2" color="textSecondary">
      Loading…
    </Typography>
  )
}

/**
 * A whole page that is still loading (the session check, the signed-in shell, the sign-in page): the loading state
 * centred in a page-height frame, not a bare line at the top left (spec 004, T052).
 */
export function PageLoadState() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100svh', p: 3 }}>
      <LoadState />
    </Box>
  )
}
