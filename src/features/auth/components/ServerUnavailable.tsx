import Alert from '@mui/material/Alert'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { Button } from '@/shared/ui/button'

import { useSession } from './session-context'

/**
 * Shown instead of the sign-in screen when the session could not be checked (FR-001, FR-002): the person may well be
 * signed in, so sending them to sign in would mislead them.
 */
export function ServerUnavailable() {
  const { state, retry } = useSession()
  if (state.status !== 'unavailable') return null
  return (
    <Stack component="main" sx={{ mx: 'auto', maxWidth: 448, alignItems: 'center', gap: 2, px: 3, py: 8, textAlign: 'center' }}>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
        Can't reach the CMS server
      </Typography>
      {/* MUI's Alert has role="alert": the reason is announced at once. */}
      <Alert severity="error" variant="outlined" sx={{ textAlign: 'left' }}>
        {state.message}
      </Alert>
      <Typography variant="body2" color="text.secondary">
        The CMS can't tell whether you're signed in until it reaches the server. Check your connection, then try again.
      </Typography>
      <Button onClick={retry} aria-disabled={state.retrying || undefined}>
        Retry
      </Button>
      <Typography role="status" variant="body2" color="text.secondary" sx={{ minHeight: 20 }}>
        {state.retrying ? 'Checking again…' : ''}
      </Typography>
    </Stack>
  )
}
