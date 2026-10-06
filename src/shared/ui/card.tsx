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

function CardTitle({ children, id }: Pick<ComponentProps<'h2'>, 'children' | 'id'>) {
  return (
    <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600 }} id={id}>
      {children}
    </Typography>
  )
}

function CardDescription({ children }: Pick<ComponentProps<'p'>, 'children'>) {
  return (
    <Typography variant="body2" color="text.secondary">
      {children}
    </Typography>
  )
}

export { Card, CardDescription, CardTitle }
