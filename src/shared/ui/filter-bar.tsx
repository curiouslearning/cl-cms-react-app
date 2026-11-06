import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import type { SxProps, Theme } from '@mui/material/styles'
import { useId, type ReactNode } from 'react'

export interface FilterBarProps {
  /** The group's accessible name and its visible lead-in. Default "Filter". */
  readonly label?: string
  /** The controls (for example `NativeSelect compact`), each with its own accessible name. */
  readonly children: ReactNode
  /** End-aligned text such as "Showing 8 of 742 · snapshot sw-2026-10-30.1". */
  readonly summary?: ReactNode
  /** Merged last, so it overrides the defaults such as the bottom margin (`mb: 1.5`). */
  readonly sx?: SxProps<Theme>
}

/**
 * A row of filter controls above a list (spec 015, US3 scenario 4): a named group with a visible lead-in, the controls,
 * and an end-aligned summary. It wraps on narrow widths.
 */
export function FilterBar({ label = 'Filter', children, summary, sx }: FilterBarProps) {
  const labelId = useId()
  return (
    <Stack
      role="group"
      aria-labelledby={labelId}
      direction="row"
      sx={[{ flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mb: 1.5 }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
    >
      <Box id={labelId} component="span" sx={{ typography: 'body2', fontWeight: 600, color: 'text.secondary' }}>
        {label}
      </Box>
      {children}
      {summary ? (
        <Box sx={{ ml: 'auto', typography: 'body2', color: 'text.secondary' }}>{summary}</Box>
      ) : null}
    </Stack>
  )
}
