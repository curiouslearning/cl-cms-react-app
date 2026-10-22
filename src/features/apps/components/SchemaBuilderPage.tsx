import Stack from '@mui/material/Stack'
import { useRef, useState, type ReactNode } from 'react'
import { Link as RouterDomLink, useParams, useSearchParams } from 'react-router'

import { errorMessage, useApi, type App, type Definition, type SchemaVersion, type SchemaVersionSummary } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted, Row } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'

import { CheckStatus } from '../builder/CheckStatus'
import { PreviewPanel } from '../builder/PreviewPanel'
import { ProblemMarker, ProblemSummary, ProblemText } from '../builder/ProblemSummary'
import { SchemaBuilder, type SchemaBuilderHandle } from '../builder/SchemaBuilder'
import { useSchemaCheck } from '../builder/useSchemaCheck'
import { place, rowsOf, starterDefinition } from '../model/definition'
import { appPath, isMissing } from '../model/appRules'
import { AppNotFound } from './AppFormPage'

interface Loaded {
  readonly app: App
  /** The highest revision (what saves compare with and number after); `null` when the app has none. */
  readonly latest: SchemaVersionSummary | null
  /** The version the tree starts from: the latest, or `?from=N`; `null` for an app without a version. */
  readonly start: SchemaVersion | null
}

/** Reads `?from=N` (an older revision to start from, research R18). */
function fromParam(value: string | null): number | undefined {
  if (value === null || !/^[1-9]\d*$/.test(value)) return undefined
  return Number(value)
}

function StartInfo({ loaded }: { readonly loaded: Loaded }) {
  const { start, latest } = loaded
  if (start === null) return <Muted>This app has no schema version yet: the builder starts from an empty document, version 1.0.0.</Muted>
  return (
    <Row>
      <Muted>
        Editing from revision {start.revision} (version {start.schemaVersion})
        {latest && latest.revision !== start.revision ? `; the latest is revision ${String(latest.revision)} (version ${latest.schemaVersion}), which changes are compared with` : ''}.
      </Muted>
      {start.active ? <Badge variant="success">Active</Badge> : <Badge variant="outline">Not active</Badge>}
      {start.latest ? <Badge>Latest</Badge> : null}
    </Row>
  )
}

/** The builder over the loaded definition; it keeps the admin's edits in page state (research R10). */
function Builder({ loaded }: { readonly loaded: Loaded }) {
  const [definition, setDefinition] = useState<Definition>(() => loaded.start?.definition ?? starterDefinition())
  const check = useSchemaCheck(loaded.app.id, definition)
  const builder = useRef<SchemaBuilderHandle>(null)
  const rows = rowsOf(definition)
  // Problems are shown only for the definition they were computed for (U4): the hook answers `checking` otherwise.
  const problems = check.state.status === 'ready' ? [...check.state.result.errors, ...check.state.result.warnings] : []
  const placed = place(rows, problems)
  return (
    <Stack sx={{ gap: 2 }}>
      <Card aria-labelledby="schema-builder-title">
        <Row>
          <CardTitle id="schema-builder-title">Schema of {loaded.app.name}</CardTitle>
          <Stack direction="row" sx={{ ml: 'auto', gap: 1 }}>
            <Button asChild variant="outline" size="sm">
              <RouterDomLink to={appPath(loaded.app.id)}>Back to app</RouterDomLink>
            </Button>
          </Stack>
        </Row>
        <StartInfo loaded={loaded} />
        <CheckStatus state={check.state} onRetry={check.retry} />
      </Card>
      <SchemaBuilder
        ref={builder}
        definition={definition}
        onChange={setDefinition}
        decorate={(row) => <ProblemMarker problems={placed.byRow.get(row.pointer) ?? []} />}
        rowDetails={(row) => {
          const here = placed.byRow.get(row.pointer) ?? []
          return here.length ? (
            <Stack component="ul" aria-label="Problems here" sx={{ listStyle: 'none', m: 0, p: 0, gap: 0.5 }}>
              {here.map((problem, i) => (
                <li key={i}>
                  <ProblemText problem={problem} />
                </li>
              ))}
            </Stack>
          ) : null
        }}
      />
      {check.state.status === 'ready' ? <ProblemSummary problems={problems} rows={rows} onSelect={(pointer) => builder.current?.select(pointer)} /> : null}
      <PreviewPanel schema={check.lastCompiled} stale={!(check.state.status === 'ready' && check.state.result.compiled === check.lastCompiled)} />
    </Stack>
  )
}

/** `/apps/:id/schema` (admins): the schema builder (spec 013, US1). */
export function SchemaBuilderPage() {
  const { id = '' } = useParams()
  const [search] = useSearchParams()
  const from = fromParam(search.get('from'))
  const api = useApi()
  const loaded = useAsync(async (): Promise<Loaded> => {
    const [app, versions] = await Promise.all([api.apps.get(id), api.schemas.versions(id)])
    const latest = versions[0] ?? null
    const revision = from ?? latest?.revision
    const start = revision === undefined ? null : await api.schemas.version(id, revision)
    return { app, latest, start }
  }, [api, id, from])
  let body: ReactNode
  if (loaded.status === 'error' && isMissing(loaded.error)) body = <AppNotFound id={id} />
  else if (loaded.status === 'error') {
    body = <LoadFailure message={`Couldn't load the schema: ${errorMessage(loaded.error)}`} onRetry={loaded.reload} />
  } else if (loaded.status === 'ready') {
    body = <Builder key={`${loaded.data.app.id}:${String(loaded.data.start?.revision ?? 0)}`} loaded={loaded.data} />
  } else body = <LoadState />
  return (
    <>
      <PageHeader title="Apps" />
      {body}
    </>
  )
}
