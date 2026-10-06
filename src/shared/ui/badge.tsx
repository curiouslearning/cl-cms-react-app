import Chip, { type ChipProps } from '@mui/material/Chip'
import type { MouseEventHandler, ReactNode } from 'react'

type Variant = 'default' | 'success' | 'warning' | 'destructive' | 'outline'

const LOOK: Record<Variant, Pick<ChipProps, 'color' | 'variant'>> = {
  default: { color: 'default', variant: 'filled' },
  success: { color: 'success', variant: 'outlined' },
  warning: { color: 'warning', variant: 'outlined' },
  destructive: { color: 'error', variant: 'outlined' },
  outline: { color: 'default', variant: 'outlined' },
}

interface BadgeProps {
  readonly variant?: Variant | null | undefined
  readonly children: ReactNode
  readonly title?: string | undefined
  readonly className?: string | undefined
  /** Makes the badge a native button (for example the inventory's channel toggle). */
  readonly onClick?: MouseEventHandler<HTMLButtonElement> | undefined
  readonly 'aria-label'?: string | undefined
}

/**
 * A small status label on MUI `Chip` (spec 004, research §R6). Semantic colors are outlined, so their text is the
 * palette's main color on the surface, which `theme.spec.ts` checks for AA contrast.
 */
function Badge({ variant, children, onClick, ...props }: BadgeProps) {
  const look = LOOK[variant ?? 'default']
  if (onClick) {
    return <Chip component="button" type="button" size="small" label={children} onClick={onClick} {...look} {...props} />
  }
  return <Chip size="small" label={children} {...look} {...props} />
}

export { Badge }
export type { BadgeProps }
