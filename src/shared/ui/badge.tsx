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

interface BadgeBase {
  readonly variant?: Variant | null | undefined
  readonly children: ReactNode
  readonly title?: string | undefined
}

/** A plain label has no role of its own, so it takes no `aria-label`. */
interface PlainBadgeProps extends BadgeBase {
  readonly onClick?: undefined
  readonly 'aria-label'?: never
}

/** Makes the badge a native button (for example the inventory's channel toggle); `aria-label` is allowed here only. */
interface ButtonBadgeProps extends BadgeBase {
  readonly onClick: MouseEventHandler<HTMLButtonElement>
  readonly 'aria-label'?: string | undefined
}

type BadgeProps = PlainBadgeProps | ButtonBadgeProps

/**
 * A small status label (spec 004, research §R6): the variants map onto the theme's status tones (`StatusChip`), whose
 * pairs `theme.spec.tsx` checks for AA contrast. `outline` is a transparent chip with a border.
 */
function Badge({ variant, children, ...props }: BadgeProps) {
  const chosen = variant ?? 'default'
  if (chosen !== 'outline') {
    return props.onClick ? (
      <StatusChip tone={TONE[chosen]} {...props}>
        {children}
      </StatusChip>
    ) : (
      <StatusChip tone={TONE[chosen]} title={props.title}>
        {children}
      </StatusChip>
    )
  }
  if (props.onClick) {
    return <Chip component="button" type="button" size="small" label={children} variant="outlined" {...props} />
  }
  return <Chip size="small" label={children} variant="outlined" title={props.title} />
}

export { Badge }
export type { BadgeProps }
