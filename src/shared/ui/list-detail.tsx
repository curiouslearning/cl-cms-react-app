import Box from '@mui/material/Box'
import { useTheme, type SxProps, type Theme } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { ReactNode } from 'react'

export interface ListDetailLayoutProps {
  /** The list, usually a `SectionCard padding="compact"` holding a table. */
  readonly list: ReactNode
  /** The content of the detail panel; it shows its own empty state when nothing is selected. */
  readonly detail: ReactNode
  /** The panel's accessible name, for example "Asset detail". */
  readonly detailLabel: string
  /** Merged last into the outer grid. */
  readonly sx?: SxProps<Theme>
}

/**
 * A list with a detail panel beside it (spec 015, US3 scenario 5): side by side from the `lg` breakpoint with the panel
 * sticky, stacked (list first, then the panel) below it. The desktop layout is the default and narrow screens are
 * handled with a max-width query, so a test environment without media queries renders the desktop layout.
 */
export function ListDetailLayout({ list, detail, detailLabel, sx }: ListDetailLayoutProps) {
  // From `lg` the aside is the scroll container (overflow + max-height), so keyboard users must be able to focus it to
  // scroll it (axe `scrollable-region-focusable`). Stacked below `lg` it does not scroll and stays out of the tab order.
  const scrolls = !useMediaQuery(useTheme().breakpoints.down('lg'))
  return (
    <Box
      sx={[
        (theme) => ({
          display: 'grid',
          gap: 2,
          alignItems: 'start',
          gridTemplateColumns: 'minmax(0, 3fr) minmax(320px, 1fr)',
          [theme.breakpoints.down('lg')]: { gridTemplateColumns: 'minmax(0, 1fr)' },
        }),
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      <Box sx={{ minWidth: 0 }}>{list}</Box>
      <Box
        component="aside"
        aria-label={detailLabel}
        {...(scrolls ? { tabIndex: 0 } : {})}
        sx={(theme) => ({
          position: 'sticky',
          top: 16,
          maxHeight: 'calc(100svh - 32px)',
          overflow: 'auto',
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
          borderRadius: `${String(theme.shape.cardRadius)}px`,
          p: 2.5,
          minWidth: 0,
          [theme.breakpoints.down('lg')]: { position: 'static', maxHeight: 'none', overflow: 'visible' },
        })}
      >
        {detail}
      </Box>
    </Box>
  )
}
