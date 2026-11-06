import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { SxProps, Theme } from '@mui/material/styles'
import { useId, type ReactNode, type Ref } from 'react'

export interface SectionCardProps {
  /** The `<h2>`; it also names the `<section>`. */
  readonly title: string
  /** The end of the header row (for example a link such as "All languages"). */
  readonly action?: ReactNode
  readonly children: ReactNode
  /** `compact` is for a card that holds only a table (4px 16px 8px). */
  readonly padding?: 'default' | 'compact'
  /** The title's id; generated when omitted. */
  readonly titleId?: string
  /** Ref to the `<h2>`, so a page can move focus to it (for example after removing an item). */
  readonly titleRef?: Ref<HTMLHeadingElement>
  /** `-1` makes the title programmatically focusable; `0` puts it in the tab order. */
  readonly titleTabIndex?: -1 | 0
  /** Merged last, so it overrides the defaults such as the bottom margin (`mb: 2`). */
  readonly sx?: SxProps<Theme>
}

/**
 * The design's card: an outlined surface with its title in a header row, rendered as a `<section>` named by its `h2`
 * (spec 015). Use it for each block of a page.
 */
export function SectionCard({ title, action, children, padding = 'default', titleId, titleRef, titleTabIndex, sx }: SectionCardProps) {
  const generated = useId()
  const id = titleId ?? generated
  return (
    <Paper
      component="section"
      variant="outlined"
      aria-labelledby={id}
      sx={[{ p: padding === 'compact' ? '4px 16px 8px' : '20px', mb: 2, minWidth: 0 }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
    >
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1.5, mb: padding === 'compact' ? 0 : 1.5, pt: padding === 'compact' ? 1.5 : 0, pb: padding === 'compact' ? 0.5 : 0 }}>
        <Typography component="h2" variant="h2" id={id} ref={titleRef} {...(titleTabIndex === undefined ? {} : { tabIndex: titleTabIndex })}>
          {title}
        </Typography>
        {action ? <Box sx={{ typography: 'body2' }}>{action}</Box> : null}
      </Stack>
      {children}
    </Paper>
  )
}
