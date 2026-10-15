import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import type { ComponentProps } from 'react'

/** A titled section of a page: an outlined MUI surface rendered as `<section>` (named by `aria-label`/`labelledby`). */
function Card({ children, ...props }: Omit<ComponentProps<'section'>, 'color' | 'ref'>) {
  return (
    <Paper
      component="section"
      variant="outlined"
      sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, p: 2, mb: 2, borderRadius: 3 }}
      {...props}
    >
      {children}
    </Paper>
  )
}

/** `ref` and `tabIndex={-1}` let a page move focus to the title, e.g. after removing an item the focus was on. */
function CardTitle({ children, id, ref, tabIndex }: Pick<ComponentProps<'h2'>, 'children' | 'id' | 'ref' | 'tabIndex'>) {
  return (
    <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600 }} id={id} ref={ref} tabIndex={tabIndex}>
      {children}
    </Typography>
  )
}

function CardDescription({ children }: Pick<ComponentProps<'p'>, 'children'>) {
  return (
    <Typography variant="body2" color="textSecondary">
      {children}
    </Typography>
  )
}

export { Card, CardDescription, CardTitle }
