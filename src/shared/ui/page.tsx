import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

/** Page heading used by every section. */
export function PageHeader({ title, children }: { readonly title: string; readonly children?: ReactNode }) {
  return (
    <Stack direction="row" sx={{ mb: 2, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      {children}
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
    <Typography role="status" variant="body2" color="text.secondary">
      Loading…
    </Typography>
  )
}
