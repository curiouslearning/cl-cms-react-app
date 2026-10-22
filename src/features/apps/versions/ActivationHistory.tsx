import Box from '@mui/material/Box'
import { useId } from 'react'

import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Card, CardTitle } from '@/shared/ui/card'
import { ErrorText, Muted } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState } from '@/shared/ui/page'

/** Every activation of an app's schema versions, newest first (spec 013, US8 scenario 5). */
export function ActivationHistory({ appId }: { readonly appId: string }) {
  const id = useId()
  const api = useApi()
  const history = useAsync(() => api.schemas.activations(appId), [api, appId])
  return (
    <Card aria-labelledby={`${id}-title`}>
      <CardTitle id={`${id}-title`}>Activation history</CardTitle>
      {history.status === 'error' ? (
        <ErrorText>Couldn’t load the history: {errorMessage(history.error)}</ErrorText>
      ) : history.status !== 'ready' ? (
        <LoadState />
      ) : history.data.length === 0 ? (
        <Muted>No version has been activated yet.</Muted>
      ) : (
        <Box component="ol" aria-label="Activations" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.5, typography: 'body2' }}>
          {history.data.map((a) => (
            <li key={a.id}>
              Revision {a.revision} (version {a.schemaVersion}) activated <LocalTime value={a.activatedAt} /> by {a.activatedBy}
              {a.previousRevision === null ? ', the first activation.' : `, replacing revision ${String(a.previousRevision)}.`}
            </li>
          ))}
        </Box>
      )}
    </Card>
  )
}
