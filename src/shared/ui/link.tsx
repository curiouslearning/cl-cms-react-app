import MuiLink, { type LinkProps as MuiLinkProps } from '@mui/material/Link'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface RouterLinkProps {
  readonly to: string
  readonly children: ReactNode
  readonly variant?: MuiLinkProps['variant']
  readonly 'aria-label'?: string | undefined
}

/** An in-app link: MUI `Link` styling (underlined, theme color, visible focus) with router navigation. */
export function RouterLink({ to, children, variant = 'body2', ...props }: RouterLinkProps) {
  return (
    <MuiLink component={Link} to={to} variant={variant} underline="always" sx={{ textUnderlineOffset: 4 }} {...props}>
      {children}
    </MuiLink>
  )
}
