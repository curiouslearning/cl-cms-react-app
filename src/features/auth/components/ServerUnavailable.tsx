import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

import { Button } from '@/shared/ui/button'
import { Notice } from '@/shared/ui/notice'

import { OUTAGE_HEADING, OUTAGE_TEXT } from '../model/outage'
import { useSession } from './session-context'

/**
 * Shown instead of the sign-in screen when the session could not be checked (FR-001, FR-002): the person may well be
 * signed in, so sending them to sign in would mislead them.
 */
export function ServerUnavailable() {
  const { state, retry } = useSession()
  if (state.status !== 'unavailable') return null
  return (
    <Box component="main" sx={{ display: 'flex', flexDirection: 'column', mx: 'auto', maxWidth: 448, alignItems: 'center', gap: 2, px: 3, py: 8, textAlign: 'center' }}>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
        {OUTAGE_HEADING[state.reason]}
      </Typography>
      {/* role="alert": the reason is announced at once, in plain words; the technical detail follows in small print. */}
      <Notice tone="error" role="alert">
        {OUTAGE_TEXT[state.reason]}
      </Notice>
      {/* No answer means there is no detail beyond the sentence. */}
      {state.reason !== 'no-answer' ? (
        <Typography variant="caption" color="textSecondary" sx={{ overflowWrap: 'anywhere' }}>
          Details: {state.message}
        </Typography>
      ) : null}
      <Typography variant="body2" color="textSecondary">
        The CMS can't tell whether you're signed in until the server answers this check.
      </Typography>
      <Button onClick={retry} aria-disabled={state.retrying || undefined}>
        Retry
      </Button>
      <Typography role="status" variant="body2" color="textSecondary" sx={{ minHeight: 20 }}>
        {state.retrying ? 'Checking again…' : ''}
      </Typography>
    </Box>
  )
}
