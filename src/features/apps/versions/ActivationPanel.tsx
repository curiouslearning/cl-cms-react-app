import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useId, useState } from 'react'

import { isAdmin, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type App, type BlockingContent, type SchemaVersion } from '@/shared/api'
import { activationBlockedOf } from '@/shared/api/schemaErrors'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadState } from '@/shared/ui/page'

import { contentPath } from '../model/appRules'

const REASONS: Readonly<Record<BlockingContent['reason'], string>> = {
  'missing-version': 'has no version for this schema version',
  'previous-release-edit': 'was edited by the previous release and must be re-saved or re-resolved first',
}

function BlockingList({ app, blocking }: { readonly app: App; readonly blocking: readonly BlockingContent[] }) {
  return (
    <Box component="ul" aria-label="Contents that block activation" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.5 }}>
      {blocking.map((b) => (
        <li key={b.contentId}>
          <RouterLink to={contentPath(app.id, b.contentId)}>{b.name}</RouterLink>{' '}
          <Typography component="span" variant="body2">
            ({b.langCode}) {REASONS[b.reason]}.
          </Typography>
        </li>
      ))}
    </Box>
  )
}

/**
 * Activation of one schema version (spec 013, US8 scenarios 1–4, 6): its readiness (or what blocks it, each content
 * linked), and for admins Activate after a confirmation; a 409 `ACTIVATION_BLOCKED` shows its list. An older version is
 * activated the same way (switch back).
 */
export function ActivationPanel({ app, version, onActivated }: { readonly app: App; readonly version: SchemaVersion; readonly onActivated: (version: SchemaVersion) => void }) {
  const id = useId()
  const api = useApi()
  const confirm = useConfirm()
  const admin = isAdmin(useCurrentUser().role)
  const readiness = useAsync(() => api.schemas.readiness(app.id, version.revision), [api, app.id, version.revision])
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<readonly BlockingContent[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const activate = async () => {
    const ok = await confirm({
      title: `Activate version ${version.schemaVersion}?`,
      description: `Every content of ${app.name} switches to its version for ${version.schemaVersion}, and the app receives these documents from now on. You can switch back later.`,
      confirmLabel: 'Activate',
    })
    if (!ok) return
    setBusy(true)
    setError(null)
    setRefused(null)
    try {
      onActivated(await api.schemas.activate(app.id, version.revision))
    } catch (e) {
      const blocked = activationBlockedOf(e)
      if (blocked) setRefused(blocked.blocking)
      else setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  let body
  if (version.active) body = <Muted>This is the active version: the content form and what the app receives.</Muted>
  else if (readiness.status === 'error') body = <ErrorText>Couldn’t check the readiness: {errorMessage(readiness.error)}</ErrorText>
  else if (readiness.status !== 'ready') body = <LoadState />
  else {
    const blocking = refused ?? readiness.data.blocking
    body = (
      <>
        {refused ? (
          <ErrorText>Activation was refused: these contents still block it.</ErrorText>
        ) : blocking.length ? (
          <Typography variant="body2">Not ready: {blocking.length === 1 ? 'one content blocks' : `${String(blocking.length)} contents block`} activation.</Typography>
        ) : (
          <Typography variant="body2">Ready to activate: every content has a version for {version.schemaVersion}.</Typography>
        )}
        {blocking.length ? <BlockingList app={app} blocking={blocking} /> : null}
        {admin ? (
          <Row>
            <Button aria-disabled={busy || blocking.length > 0 || undefined} onClick={busy || blocking.length > 0 ? undefined : () => void activate()}>
              {busy ? 'Activating…' : `Activate version ${version.schemaVersion}`}
            </Button>
          </Row>
        ) : null}
      </>
    )
  }
  return (
    <Card aria-labelledby={`${id}-title`}>
      <CardTitle id={`${id}-title`}>Activation</CardTitle>
      {body}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Card>
  )
}
