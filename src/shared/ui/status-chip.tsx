import Chip from '@mui/material/Chip'
import type { MouseEventHandler, ReactNode } from 'react'

import type { StatusTone } from './status-tones'

export type { StatusTone }

interface StatusChipBase {
  /** The tint: green, purple, grey, red, amber or blue (the design's status palette). */
  readonly tone: StatusTone
  /** The label. State is never carried by colour alone, so the text always says it. */
  readonly children: ReactNode
  readonly title?: string | undefined
}

/** Plain text in a pill: it has no role of its own, so it takes no `aria-label`. */
interface StatusChipPlain extends StatusChipBase {
  readonly onClick?: undefined
  readonly 'aria-label'?: never
}

/** A native button (for example a channel toggle); `aria-label` is allowed here only. */
interface StatusChipButton extends StatusChipBase {
  readonly onClick: MouseEventHandler<HTMLButtonElement>
  readonly 'aria-label'?: string | undefined
}

export type StatusChipProps = StatusChipPlain | StatusChipButton

/**
 * A status pill in one of the six tones of the theme (`palette.status`, contrast checked in `theme.spec.tsx`).
 * Without `onClick` it is plain text in a pill; with it, a native button.
 */
export function StatusChip({ tone, children, ...props }: StatusChipProps) {
  const sx = {
    bgcolor: `var(--mui-palette-status-${tone}-bg)`,
    color: `var(--mui-palette-status-${tone}-fg)`,
    '&:hover': { bgcolor: `var(--mui-palette-status-${tone}-bg)` },
  }
  if (props.onClick) {
    return <Chip component="button" type="button" size="small" label={children} sx={sx} {...props} />
  }
  return <Chip size="small" label={children} sx={sx} title={props.title} />
}
