import Box from '@mui/material/Box'

/**
 * Spec 025 AC4: the live revision is a rollback, so app users have older content than the CMS. The next Publish
 * publishes the current CMS data, which brings back whatever the rollback undid. Not announced: it is part of the page.
 */
export function RollbackBanner({ rollbackOf }: { readonly rollbackOf: number }) {
  return (
    <Box
      role="note"
      aria-label="Rollback is live"
      sx={{ mb: 2, px: 2, py: 1.5, borderRadius: 1, typography: 'body2', bgcolor: 'status.amber.bg', color: 'status.amber.fg' }}
    >
      App users have revision {rollbackOf} again. The next Publish publishes the current CMS data, including whatever the
      rollback undid.
    </Box>
  )
}
