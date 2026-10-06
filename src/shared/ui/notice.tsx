import Box from '@mui/material/Box'
import type { ReactNode } from 'react'

/**
 * A boxed message on the start-up screens (sign-in, server unavailable). Built on `Box`, so the start-up
 * bundle carries neither Paper nor Alert (spec 004, T027, T038). `role` says how it is announced: `alert` at once, `note` not at all.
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
    <Box
      role={role}
      sx={{ border: 1, borderRadius: 1, bgcolor: 'background.paper', px: 2, py: 1.5, typography: 'body2', textAlign: 'left', borderColor: tone === 'error' ? 'error.main' : 'primary.main', color: tone === 'error' ? 'error.main' : 'text.primary' }}
    >
      {children}
    </Box>
  )
}
