import Chip from '@mui/material/Chip'
import type { ReactNode } from 'react'

import type { StatusTone } from './status-tones'

export type { StatusTone }

export interface StatusChipProps {
  /** The tint: green, purple, grey, red, amber or blue (the design's status palette). */
  readonly tone: StatusTone
  /** The label. State is never carried by colour alone, so the text always says it. */
  readonly children: ReactNode
  readonly title?: string | undefined
  /** A chip has no role of its own, so it takes no `aria-label`. */
  readonly 'aria-label'?: never
}

/**
 * A status pill in one of the six tones of the theme (`palette.status`, contrast checked in `theme.spec.tsx`). It is
 * plain text in a pill: it has no role of its own and takes no `aria-label`.
 */
export function StatusChip({ tone, children, title }: StatusChipProps) {
  const sx = {
    bgcolor: `var(--mui-palette-status-${tone}-bg)`,
    color: `var(--mui-palette-status-${tone}-fg)`,
  }
  return <Chip size="small" label={children} sx={sx} title={title} />
}
