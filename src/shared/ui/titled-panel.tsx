import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useId, type ReactNode, type Ref } from 'react'

import { panelSx } from './panel'

export interface TitledPanelProps {
  readonly title: string
  /** For a page that moves the focus to the title. */
  readonly headingRef?: Ref<HTMLHeadingElement>
  readonly chip?: ReactNode
  /** A quiet line under the title. */
  readonly details?: ReactNode
  readonly actions?: ReactNode
  readonly children: ReactNode
}

/**
 * The panel of one record (a manifest, a group, a review assignment): a region named by its `h2`, with its chips, a
 * details line and what can be done with it beside the title. One column no wider than the panel: a wide child (a table)
 * scrolls in its own container, not the page.
 */
export function TitledPanel({ title, headingRef, chip, details, actions, children }: TitledPanelProps) {
  const headingId = useId()
  return (
    <Box component="section" aria-labelledby={headingId} sx={{ ...panelSx, p: 2.5, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1.5 }}>
        <Box sx={{ flex: '1 1 260px', minWidth: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.5 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            <Typography component="h2" variant="h2" id={headingId} ref={headingRef} tabIndex={-1} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {title}
            </Typography>
            {chip}
          </Box>
          {details ? <Box sx={{ typography: 'body2', color: 'text.secondary' }}>{details}</Box> : null}
        </Box>
        {actions ? <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>{actions}</Box> : null}
      </Box>
      {children}
    </Box>
  )
}
