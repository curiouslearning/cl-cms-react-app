import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

interface PageHeaderBase {
  /** The page's single `<h1>`; a node is allowed (for example a name with a visually hidden suffix), but it stays one h1. */
  readonly title: ReactNode
  /** Above the title: a small label, or a language/app picker. */
  readonly eyebrow?: ReactNode
  /** Below the title, in secondary text. */
  readonly description?: ReactNode
}

/** The right-hand side (buttons, links); wraps under the title on narrow widths. */
interface PageHeaderWithActions extends PageHeaderBase {
  readonly actions?: ReactNode
  readonly children?: never
}

/** @deprecated The legacy way to pass the actions, used by the pages written before `actions` existed. Use `actions`. */
interface PageHeaderWithChildren extends PageHeaderBase {
  readonly children?: ReactNode
  readonly actions?: never
}

/** `actions` and the legacy `children` are mutually exclusive. */
export type PageHeaderProps = PageHeaderWithActions | PageHeaderWithChildren

/** Page heading used by every section (spec 015): optional eyebrow, the `h1`, an optional description and actions. */
export function PageHeader({ title, eyebrow, description, actions, children }: PageHeaderProps) {
  const right = actions ?? children
  return (
    <Stack direction="row" sx={{ mb: 2.5, flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1.5 }}>
      <Stack sx={{ gap: 0.5, minWidth: 0 }}>
        {eyebrow ? (
          <Box sx={{ typography: 'caption', color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            {eyebrow}
          </Box>
        ) : null}
        <Typography component="h1" variant="h1">
          {title}
        </Typography>
        {description ? (
          <Typography component="div" sx={{ fontSize: '0.9375rem', color: 'text.secondary' }}>
            {description}
          </Typography>
        ) : null}
      </Stack>
      {right ? (
        <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          {right}
        </Stack>
      ) : null}
    </Stack>
  )
}

/** "Loading…" / error placeholder for a section's data. */
export function LoadState({ error }: { readonly error?: string | undefined }) {
  if (error !== undefined) {
    return (
      <Typography role="alert" variant="body2" color="error">
        {error}
      </Typography>
    )
  }
  return (
    <Typography role="status" variant="body2" color="textSecondary">
      Loading…
    </Typography>
  )
}

/**
 * A whole page that is still loading (the session check, the signed-in shell, the sign-in page): the loading state
 * centred in a page-height frame, not a bare line at the top left (spec 004, T052).
 */
export function PageLoadState() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100svh', p: 3 }}>
      <LoadState />
    </Box>
  )
}
