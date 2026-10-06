import Paper from '@mui/material/Paper'
import type { ReactNode } from 'react'

/**
 * A boxed message on the start-up screens (sign-in, server unavailable). Built on `Paper`, already in the start-up
 * bundle, rather than MUI `Alert` (spec 004, T027). `role` says how it is announced: `alert` at once, `note` not at all.
 */
export function Notice({
  children,
  tone,
  role,
}: {
  readonly children: ReactNode
  readonly tone: 'error' | 'info'
  readonly role: 'alert' | 'note'
}) {
  return (
    <Paper
      variant="outlined"
      role={role}
      sx={{ px: 2, py: 1.5, typography: 'body2', textAlign: 'left', borderColor: tone === 'error' ? 'error.main' : 'primary.main', color: tone === 'error' ? 'error.main' : 'text.primary' }}
    >
      {children}
    </Paper>
  )
}
