import Chip from '@mui/material/Chip'
import type { ReactNode } from 'react'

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
  /** A badge has no role of its own, so it takes no `aria-label`. */
  readonly 'aria-label'?: never
}

/**
 * A small status label (spec 004, research §R6): the variants map onto the theme's status tones (`StatusChip`), whose
 * pairs `theme.spec.tsx` checks for AA contrast. `outline` is a transparent chip with a border. It is plain text: it
 * has no role of its own and takes no `aria-label`.
 */
function Badge({ variant, children, title }: BadgeProps) {
  const chosen = variant ?? 'default'
  if (chosen !== 'outline') {
    return (
      <StatusChip tone={TONE[chosen]} title={title}>
        {children}
      </StatusChip>
    )
  }
  return <Chip size="small" label={children} variant="outlined" title={title} />
}

export { Badge }
export type { BadgeProps }
