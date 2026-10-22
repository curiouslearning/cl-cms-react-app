import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'

import { ApiError, errorMessage, useApi, type App, type AppContent, type SchemaVersionSummary, type ValidationIssue } from '@/shared/api'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { ErrorText, Row } from '@/shared/ui/layout'

import { ValidationIssues } from '../components/ValidationIssues'
import { contentFlags, KIND_NAMES, REASONS } from '../model/contentFlags'

/**
 * The shown content version's state (spec 013, US6 scenarios 1–4): the content's badges, a note when the version is not
 * for the active schema version (with the way to it), its outdated references in words, and Re-resolve for editors
 * (one content version per call; no bulk action).
 */
export function ContentVersionStatus({
  app,
  content,
  schemaVersions,
  editable,
  onOpen,
  onCreate,
  onResolved,
}: {
  readonly app: App
  readonly content: AppContent
  readonly schemaVersions: readonly SchemaVersionSummary[]
  readonly editable: boolean
  readonly onOpen: (revision: number) => void
  readonly onCreate: (revision: number) => void
  readonly onResolved: () => void
}) {
  const api = useApi()
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<{ readonly message: string; readonly issues: readonly ValidationIssue[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const flags = contentFlags(content)
  const shown = content.version
  const active = schemaVersions.find((v) => v.active)
  const hasActive = content.versions.some((v) => v.active)

  const resolve = async () => {
    if (!shown) return
    setBusy(true)
    setRefused(null)
    setError(null)
    try {
      await api.appContents.resolve(app.id, content.id, { schemaRevision: shown.schemaRevision })
      onResolved()
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) setRefused({ message: e.message, issues: e.issues })
      else setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      {flags.length ? (
        <Row gap={0.5}>
          {flags.map((flag) => (
            <Badge key={flag.key} variant={flag.tone}>
              {flag.label}
            </Badge>
          ))}
        </Row>
      ) : null}
      {shown?.schemaOutdated && active ? (
        <Box role="note" sx={{ display: 'grid', gap: 0.5 }}>
          <Typography variant="body2">
            This version is for {shown.schemaVersion}; the active schema version is {active.schemaVersion}. Saving here changes this version only, not what
            the app receives.
          </Typography>
          <Row>
            {hasActive ? (
              <Button variant="outline" size="sm" onClick={() => onOpen(active.revision)}>
                Open the version for {active.schemaVersion}
              </Button>
            ) : editable ? (
              <Button variant="outline" size="sm" onClick={() => onCreate(active.revision)}>
                Create version for {active.schemaVersion}
              </Button>
            ) : null}
          </Row>
        </Box>
      ) : null}
      {content.outdatedReferences.length ? (
        <Box sx={{ display: 'grid', gap: 0.5 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            References outdated: the app receives them as they were when this version was saved.
          </Typography>
          <Box component="ul" aria-label="Outdated references" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.25, typography: 'body2' }}>
            {content.outdatedReferences.map((r, i) => (
              <li key={i}>
                {KIND_NAMES[r.type]} {r.id} at {r.path}: {REASONS[r.reason]}.
              </li>
            ))}
          </Box>
          {editable ? (
            <Row>
              <Button size="sm" aria-disabled={busy || undefined} onClick={busy ? undefined : () => void resolve()}>
                {busy ? 'Re-resolving…' : 'Re-resolve'}
              </Button>
            </Row>
          ) : null}
        </Box>
      ) : null}
      {refused ? <ValidationIssues message={refused.message} issues={refused.issues} /> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Box>
  )
}
