import Typography, { type TypographyProps } from '@mui/material/Typography'
import type { MouseEventHandler, ReactNode } from 'react'
import { Link } from 'react-router'

interface RouterLinkProps {
  readonly to: string
  readonly children: ReactNode
  readonly variant?: TypographyProps['variant']
  /** `hover` for links inside tables and lists, where an underline on every row would be noisy. */
  readonly underline?: 'always' | 'hover'
  readonly 'aria-label'?: string | undefined
  /** Runs before the navigation, which `event.preventDefault()` stops. */
  readonly onClick?: MouseEventHandler
}

/**
 * An in-app link with router navigation: underlined, in the theme's primary color, with the theme's focus ring. Built
 * on `Typography`, already in the start-up bundle, rather than MUI `Link` (spec 004, T027).
 */
export function RouterLink({ to, children, variant = 'body2', underline = 'always', ...props }: RouterLinkProps) {
  return (
    <Typography
      component={Link}
      to={to}
      variant={variant}
      sx={{
        color: 'primary.main',
        textUnderlineOffset: 4,
        textDecoration: underline === 'always' ? 'underline' : 'none',
        '&:hover': { textDecoration: 'underline' },
      }}
      {...props}
    >
      {children}
    </Typography>
  )
}
