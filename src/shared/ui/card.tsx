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

function CardTitle({ children, id, className }: Pick<ComponentProps<'h2'>, 'children' | 'id' | 'className'>) {
  return (
    <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600 }} id={id} className={className}>
      {children}
    </Typography>
  )
}

function CardDescription({ children, className }: Pick<ComponentProps<'p'>, 'children' | 'className'>) {
  return (
    <Typography variant="body2" color="text.secondary" className={className}>
      {children}
    </Typography>
  )
}

export { Card, CardDescription, CardTitle }
