import Stack from '@mui/material/Stack'
import { useId, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'

import { isAdmin, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type App, type SchemaVersion } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'

import { ProblemText } from '../builder/ProblemSummary'
import { SchemaBuilder } from '../builder/SchemaBuilder'
import { appSchemaPath, appSchemaVersionsPath, isMissing, schemaFileName } from '../model/appRules'
import { sourceText } from '../model/versions'
import { ActivationPanel } from '../versions/ActivationPanel'
import { AppNotFound } from './AppFormPage'
import { JsonViewer } from './SchemaViewer'
import { Fact, VersionBadges } from './versionFacts'

const BUMP_WORDS = { initial: 'first version', none: 'no change', patch: 'patch', minor: 'minor', major: 'major' } as const

function VersionView({ app, version, onActivated }: { readonly app: App; readonly version: SchemaVersion; readonly onActivated: (version: SchemaVersion) => void }) {
  const id = useId()
  const admin = isAdmin(useCurrentUser().role)
  const { versionSuggestion: s } = version
  const changes = [...s.breakingChanges.map((c) => ({ ...c, kind: 'Breaking' })), ...s.additiveChanges.map((c) => ({ ...c, kind: 'Additive' }))]
  const file = (kind: string) => schemaFileName(app.name, `${version.schemaVersion}${kind}`)
  return (
    <Stack sx={{ gap: 2 }}>
      <Card aria-labelledby={`${id}-title`}>
        <Row>
          <CardTitle id={`${id}-title`}>
            {app.name}: revision {version.revision} (version {version.schemaVersion})
          </CardTitle>
          <VersionBadges version={version} />
          <Row>
            {admin ? (
              <Button asChild variant="outline" size="sm">
                <Link to={appSchemaPath(app.id, version.revision)}>Start from this revision</Link>
              </Button>
            ) : null}
            <Button asChild variant="outline" size="sm">
              <Link to={appSchemaVersionsPath(app.id)}>All versions</Link>
            </Button>
          </Row>
        </Row>
        <Stack component="dl" sx={{ m: 0, gap: 0.75 }}>
          <Fact term="Source">{sourceText(version)}</Fact>
          <Fact term="Saved">
            <LocalTime value={version.createdAt} /> by {version.createdBy}
          </Fact>
          <Fact term="Contents with a version">{version.contentCount}</Fact>
          <Fact term="Contents without one">{version.missingContentCount}</Fact>
          <Fact term="Compared with">{s.latest === null ? 'nothing (the first version)' : `${s.latest} (${BUMP_WORDS[s.bump]})`}</Fact>
        </Stack>
      </Card>
      <ActivationPanel key={`${String(version.revision)}:${String(version.active)}`} app={app} version={version} onActivated={onActivated} />
      <Card aria-labelledby={`${id}-changes`}>
        <CardTitle id={`${id}-changes`}>Changes and warnings when saved</CardTitle>
        {changes.length === 0 ? <Muted>No breaking or additive change.</Muted> : (
          <Stack component="ul" sx={{ m: 0, pl: 2.5, gap: 0.25 }}>
            {changes.map((c, i) => (
              <li key={i}>
                {c.kind}: {c.message} <Muted>{c.path === '' ? '(the document)' : c.path}</Muted>
              </li>
            ))}
          </Stack>
        )}
        {version.warnings.length === 0 ? <Muted>No warning.</Muted> : (
          <Stack component="ul" aria-label="Warnings" sx={{ listStyle: 'none', m: 0, p: 0, gap: 0.5 }}>
            {version.warnings.map((w, i) => (
              <li key={i}>
                <ProblemText problem={w} />
              </li>
            ))}
          </Stack>
        )}
      </Card>
      <SchemaBuilder definition={version.definition} onChange={() => undefined} readOnly />
      <JsonViewer title="Authoring schema (content form)" label={`Authoring schema of revision ${String(version.revision)}`} value={version.compiled} fileName={file('')} />
      <JsonViewer
        title="Public schema (what the app receives)"
        label={`Public schema of revision ${String(version.revision)}`}
        value={version.publicSchema}
        fileName={file('-public')}
        downloadLabel="Download public schema"
      />
    </Stack>
  )
}

/** `/apps/:id/schema/versions/:revision`: one schema version, read-only (spec 013, US2 scenario 10). */
export function SchemaVersionPage() {
  const { id = '', revision = '' } = useParams()
  const api = useApi()
  const number = /^[1-9]\d*$/.test(revision) ? Number(revision) : 0
  const loaded = useAsync(async () => {
    const app = await api.apps.get(id)
    // An unknown revision of a known app is "version not found", not "app not found".
    const version = await api.schemas.version(id, number).catch((error: unknown) => {
      if (isMissing(error)) return null
      throw error
    })
    return { app, version }
  }, [api, id, number])
  let body: ReactNode
  if (loaded.status === 'error' && isMissing(loaded.error)) body = <AppNotFound id={id} />
  else if (loaded.status === 'error') body = <LoadFailure message={`Couldn't load the version: ${errorMessage(loaded.error)}`} onRetry={loaded.reload} />
  else if (loaded.status === 'ready') {
    const { app, version } = loaded.data
    body = version ? (
      <VersionView app={app} version={version} onActivated={(activated) => loaded.setData((d) => ({ ...d, version: activated }))} />
    ) : (
      <Card aria-labelledby="version-missing">
        <CardTitle id="version-missing">Version not found</CardTitle>
        <Muted>{app.name} has no revision "{revision}".</Muted>
        <RouterLink to={appSchemaVersionsPath(app.id)}>All versions</RouterLink>
      </Card>
    )
  } else body = <LoadState />
  return (
    <>
      <PageHeader title="Game library" />
      {body}
    </>
  )
}
