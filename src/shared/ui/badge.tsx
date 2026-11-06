import Chip from '@mui/material/Chip'
import type { MouseEventHandler, ReactNode } from 'react'

import { StatusChip, type StatusTone } from './status-chip'

type Variant = 'default' | 'success' | 'warning' | 'destructive' | 'outline'

/** The status tone each filled variant maps onto (spec 015, research R7). `outline` stays an outlined chip. */
const TONE: Record<Exclude<Variant, 'outline'>, StatusTone> = {
  default: 'grey',
  success: 'green',
  warning: 'amber',
  destructive: 'red',
}

interface BadgeProps {
  readonly variant?: Variant | null | undefined
  readonly children: ReactNode
  readonly title?: string | undefined
  /** Makes the badge a native button (for example the inventory's channel toggle). */
  readonly onClick?: MouseEventHandler<HTMLButtonElement> | undefined
  readonly 'aria-label'?: string | undefined
}

/**
 * A small status label (spec 004, research §R6): the variants map onto the theme's status tones (`StatusChip`), whose
 * pairs `theme.spec.tsx` checks for AA contrast. `outline` is a transparent chip with a border.
 */
function Badge({ variant, children, onClick, ...props }: BadgeProps) {
  const chosen = variant ?? 'default'
  if (chosen !== 'outline') {
    return (
      <StatusChip tone={TONE[chosen]} onClick={onClick} {...props}>
        {children}
      </StatusChip>
    )
  }
  if (onClick) {
    return <Chip component="button" type="button" size="small" label={children} onClick={onClick} variant="outlined" {...props} />
  }
  return <Chip size="small" label={children} variant="outlined" {...props} />
}

export { Badge }
export type { BadgeProps }
