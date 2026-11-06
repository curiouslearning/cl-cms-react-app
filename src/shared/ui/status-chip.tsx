import Chip from '@mui/material/Chip'
import type { MouseEventHandler, ReactNode } from 'react'

import type { StatusTone } from './status-tones'

export type { StatusTone }

export interface StatusChipProps {
  /** The tint: green, purple, grey, red, amber or blue (the design's status palette). */
  readonly tone: StatusTone
  /** The label. State is never carried by colour alone, so the text always says it. */
  readonly children: ReactNode
  readonly title?: string | undefined
  /** Makes the chip a native button (for example a channel toggle). */
  readonly onClick?: MouseEventHandler<HTMLButtonElement> | undefined
  readonly 'aria-label'?: string | undefined
}

/**
 * A status pill in one of the six tones of the theme (`palette.status`, contrast checked in `theme.spec.tsx`).
 * Without `onClick` it is plain text in a pill; with it, a native button.
 */
export function StatusChip({ tone, children, onClick, ...props }: StatusChipProps) {
  const sx = {
    bgcolor: `var(--mui-palette-status-${tone}-bg)`,
    color: `var(--mui-palette-status-${tone}-fg)`,
    '&:hover': { bgcolor: `var(--mui-palette-status-${tone}-bg)` },
  }
  if (onClick) {
    return <Chip component="button" type="button" size="small" label={children} onClick={onClick} sx={sx} {...props} />
  }
  return <Chip size="small" label={children} sx={sx} {...props} />
}
