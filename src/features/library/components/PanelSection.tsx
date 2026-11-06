import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useId, type ReactNode, type Ref } from 'react'

/**
 * One section of the detail panel (spec 016, FR-020): a heading and its content, named by it. The panel is a column of
 * these, so a later feature adds a section without touching the others. `headingRef` lets an action move focus to it.
 */
export function PanelSection({ title, children, headingRef }: { readonly title: string; readonly children: ReactNode; readonly headingRef?: Ref<HTMLHeadingElement> }) {
  const id = useId()
  return (
    <Box component="section" aria-labelledby={id} sx={{ display: 'grid', gap: 1 }}>
      <Typography component="h3" variant="subtitle2" id={id} ref={headingRef} tabIndex={-1} sx={{ color: 'text.secondary', fontWeight: 600 }}>
        {title}
      </Typography>
      {children}
    </Box>
  )
}
