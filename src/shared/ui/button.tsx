import MuiButton, { type ButtonProps as MuiButtonProps } from '@mui/material/Button'
import { Children, isValidElement, type ComponentProps, type ElementType, type ReactNode } from 'react'

type Variant = 'default' | 'destructive' | 'success' | 'outline' | 'secondary' | 'ghost' | 'link'
type Size = 'default' | 'sm' | 'lg' | 'icon'

type ButtonProps = Omit<ComponentProps<'button'>, 'color'> & {
  readonly variant?: Variant | null | undefined
  readonly size?: Size | null | undefined
  /** Render the single child element (for example a router `Link`) as the button. */
  readonly asChild?: boolean
}

const VARIANTS: Record<Variant, Pick<MuiButtonProps, 'variant' | 'color'>> = {
  default: { variant: 'contained', color: 'primary' },
  destructive: { variant: 'contained', color: 'error' },
  success: { variant: 'contained', color: 'success' },
  outline: { variant: 'outlined', color: 'primary' },
  secondary: { variant: 'contained', color: 'secondary' },
  ghost: { variant: 'text', color: 'primary' },
  link: { variant: 'text', color: 'primary' },
}

const SIZES: Record<Size, Pick<MuiButtonProps, 'size' | 'sx'>> = {
  default: { size: 'medium' },
  sm: { size: 'small' },
  lg: { size: 'large' },
  icon: { size: 'small', sx: { minWidth: 0, px: 1 } },
}

/** The CMS button: MUI `Button` behind the variants the pages use (spec 004, research §R6). */
function Button({ variant, size, asChild = false, children, ...props }: ButtonProps) {
  const look = VARIANTS[variant ?? 'default']
  const { sx, ...scale } = SIZES[size ?? 'default']
  const linkLook = variant === 'link' ? { minWidth: 0, p: 0, textDecoration: 'underline', textUnderlineOffset: 4 } : {}
  // A working button is `aria-disabled` (it keeps focus): dimmed and no pointer, but still readable: 0.7 keeps the primary text at 4.42:1 on white
  // paper (light theme) and 3.92:1 on the dark paper, above the 3:1 of WCAG 1.4.11 (not MUI's disabled grey, which is
  // below it). `src/app/theme.spec.tsx` checks every dimmed button on the page and on paper.
  const busyLook = { '&[aria-disabled="true"]': { opacity: 0.7, cursor: 'default' } }
  const common = { ...look, ...scale, sx: { ...sx, ...linkLook, ...busyLook } }

  if (asChild) {
    const child = Children.only(children)
    if (!isValidElement<Record<string, unknown>>(child)) throw new Error('Button asChild needs exactly one element')
    const { children: inner, ...childProps } = child.props
    // Justified cast: a valid element's type is always a renderable element type (an intrinsic tag or a component).
    const component = child.type as ElementType
    // Justified cast: the child's children are React children by construction.
    const label = inner as ReactNode
    return (
      <MuiButton component={component} {...common} {...props} {...childProps}>
        {label}
      </MuiButton>
    )
  }

  return (
    <MuiButton {...common} {...props}>
      {children}
    </MuiButton>
  )
}

export { Button }
export type { ButtonProps }
