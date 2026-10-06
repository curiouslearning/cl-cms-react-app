import Typography from '@mui/material/Typography'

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
