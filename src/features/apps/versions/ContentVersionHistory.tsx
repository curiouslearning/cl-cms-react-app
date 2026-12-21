import Box from '@mui/material/Box'
import { useId, useState } from 'react'

import { errorMessage, useApi, type App, type AppContent, type ContentVersion, type ContentVersionSummary } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState } from '@/shared/ui/page'

import { sourceWords, versionStateWords } from '../model/drafts'


function versionName(v: Pick<ContentVersionSummary, 'schemaVersion' | 'schemaRevision'>): string {
  return `${v.schemaVersion} (revision ${String(v.schemaRevision)})`
}

/** One content version, read-only, with "Create version from this" for editors (US9 scenario 5). */
function VersionDialog({
  app,
  content,
  summary,
  editable,
  onClose,
  onCreateFrom,
}: {
  readonly app: App
  readonly content: AppContent
  readonly summary: ContentVersionSummary
  readonly editable: boolean
  readonly onClose: () => void
  readonly onCreateFrom: (version: ContentVersionSummary) => void
}) {
  const api = useApi()
  const loaded = useAsync(() => api.appContents.version(app.id, content.id, summary.id), [api, app.id, content.id, summary.id])
  const version: ContentVersion | null = loaded.status === 'ready' ? loaded.data : null
  const error = loaded.status === 'error' ? errorMessage(loaded.error) : null
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Version for {versionName(summary)}</DialogTitle>
          <DialogDescription>
            {summary.draftStatus !== null
              ? `An AI client’s draft (${versionStateWords(summary)}): never served to the app.`
              : summary.live
                ? summary.served
                  ? 'Live and served: the app receives it.'
                  : 'Live for its schema version.'
                : 'Superseded by a newer version for the same schema version.'}{' '}
            Read only.
          </DialogDescription>
        </DialogHeader>
        {error ? <ErrorText>{error}</ErrorText> : null}
        {version ? (
          <Box
            component="pre"
            role="region"
            aria-label="Document of this version"
            tabIndex={0}
            sx={{ m: 0, p: 1.5, maxHeight: 320, overflow: 'auto', typography: 'mono', fontSize: '0.75rem', bgcolor: 'action.hover', borderRadius: 1 }}
          >
            {JSON.stringify(version.data, null, 2)}
          </Box>
        ) : error ? null : (
          <LoadState />
        )}
        <DialogFooter>
          {/* Git Issue 120: a draft becomes live only through "Accept draft", never through a copy saved from it. */}
          {editable && summary.draftStatus === null ? (
            <Button
              variant="outline"
              onClick={() => {
                onClose()
                onCreateFrom(summary)
              }}
            >
              Create version from this
            </Button>
          ) : null}
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Every version of a content, newest first (spec 013, US9 scenario 5): schema version, source, what it was based on,
 * who and when, live and served. Each opens read-only.
 */
export function ContentVersionHistory({
  app,
  content,
  editable,
  onCreateFrom,
}: {
  readonly app: App
  readonly content: AppContent
  readonly editable: boolean
  readonly onCreateFrom: (version: ContentVersionSummary) => void
}) {
  const id = useId()
  const api = useApi()
  const [open, setOpen] = useState(false)
  const [versions, setVersions] = useState<readonly ContentVersionSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shown, setShown] = useState<ContentVersionSummary | null>(null)

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next) {
      setError(null)
      api.appContents.versions(app.id, content.id).then(setVersions, (e: unknown) => setError(errorMessage(e)))
    }
  }
  const byId = new Map(versions?.map((v) => [v.id, v]) ?? [])
  return (
    <Box component="section" aria-labelledby={`${id}-title`} sx={{ display: 'grid', gap: 1 }}>
      <Row>
        <Button id={`${id}-title`} variant="outline" size="sm" aria-expanded={open} aria-controls={`${id}-list`} onClick={toggle}>
          {open ? 'Hide version history' : 'Show version history'}
        </Button>
      </Row>
      {open ? (
        <Box id={`${id}-list`}>
          {error ? <ErrorText>Couldn’t load the versions: {error}</ErrorText> : null}
          {versions === null ? (
            error ? null : <LoadState />
          ) : versions.length === 0 ? (
            <Muted>No versions yet.</Muted>
          ) : (
            <Box component="ol" aria-label="Content versions" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.75, typography: 'body2' }}>
              {versions.map((v) => {
                const based = v.basedOnVersionId === null ? null : byId.get(v.basedOnVersionId)
                return (
                  <li key={v.id}>
                    {versionName(v)}, {v.draftStatus === null ? sourceWords(v.source) : 'written by an AI client'} by {v.createdBy} <LocalTime value={v.createdAt} />
                    {based && v.source !== 'accepted' ? `, based on the version for ${versionName(based)}` : ''}
                    {` · ${versionStateWords(v)}`}{' '}
                    <Button variant="link" size="sm" onClick={() => setShown(v)} aria-label={`Open the version for ${versionName(v)} of ${v.createdAt}`}>
                      Open
                    </Button>
                  </li>
                )
              })}
            </Box>
          )}
        </Box>
      ) : null}
      {shown ? <VersionDialog app={app} content={content} summary={shown} editable={editable} onClose={() => setShown(null)} onCreateFrom={onCreateFrom} /> : null}
    </Box>
  )
}
