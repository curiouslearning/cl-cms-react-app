import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

/**
 * Small layout pieces the pages share (spec 004), so every screen spaces and colors things the same way through the
 * theme instead of repeating `sx` objects.
 */

/** A label and its control, stacked. */
export function Field({ children }: { readonly children: ReactNode }) {
  return <Stack sx={{ gap: 0.75, minWidth: 0 }}>{children}</Stack>
}

/** Form fields in one column on phones, `columns` columns from the small breakpoint up. */
export function FieldGrid({ children, columns = 2 }: { readonly children: ReactNode; readonly columns?: number }) {
  return (
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: `repeat(${String(columns)}, minmax(0, 1fr))` } }}>
      {children}
    </Box>
  )
}

/** Items side by side, wrapping when there is no room (button rows, badges). */
export function Row({ children, gap = 1 }: { readonly children: ReactNode; readonly gap?: number }) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap }}>
      {children}
    </Stack>
  )
}

/** Secondary text. */
export function Muted({ children, id }: { readonly children: ReactNode; readonly id?: string | undefined }) {
  return (
    <Typography variant="body2" color="textSecondary" id={id}>
      {children}
    </Typography>
  )
}

/** A form-level error, announced as an alert. */
export function ErrorText({ children, id }: { readonly children?: ReactNode; readonly id?: string | undefined }) {
  return (
    <Typography role="alert" variant="body2" color="error" id={id} sx={{ fontWeight: 600 }}>
      {children}
    </Typography>
  )
}

/** Inline code (slugs, language codes, URLs). */
export function Code({ children }: { readonly children: ReactNode }) {
  return (
    <Box
      component="code"
      sx={{ bgcolor: 'action.hover', borderRadius: 1, px: 0.75, fontSize: '0.75rem', typography: 'mono', wordBreak: 'break-all' }}
    >
      {children}
    </Box>
  )
}

/**
 * Text for assistive technology only. Sizes are strings: in MUI `sx` a number 1 is 100%, which made the span as wide as
 * its container and the page scroll sideways (found in the browser, Git Issue 120).
 */
export function VisuallyHidden({ children, id }: { readonly children: ReactNode; readonly id?: string | undefined }) {
  return (
    <Box
      component="span"
      id={id}
      sx={{ position: 'absolute', width: '1px', height: '1px', p: 0, m: '-1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0 }}
    >
      {children}
    </Box>
  )
}
