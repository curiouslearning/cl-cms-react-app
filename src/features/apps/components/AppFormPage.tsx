import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useId, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { errorMessage, useApi, type App, type AppPatch, type Definition, type Problem } from '@/shared/api'
import { saveFailureOf } from '@/shared/api/schemaErrors'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import { ProblemMarker, ProblemSummary } from '../builder/ProblemSummary'
import { SchemaBuilder, type SchemaBuilderHandle } from '../builder/SchemaBuilder'
import { appNameProblem, appPath, appUrlProblem, APPS_PATH, isMissing } from '../model/appRules'
import { place, rowsOf, starterDefinition } from '../model/definition'

/** The new app's schema (spec 013, US4 scenario 1): the builder without a live check (contract gap G1). */
function NewAppSchema({
  definition,
  onChange,
  problems,
}: {
  readonly definition: Definition
  readonly onChange: (definition: Definition) => void
  readonly problems: readonly Problem[]
}) {
  const id = useId()
  const builder = useRef<SchemaBuilderHandle>(null)
  const rows = rowsOf(definition)
  const placed = place(rows, problems)
  return (
    <Stack sx={{ gap: 1.5 }}>
      <Field>
        <Label htmlFor={`${id}-version`}>Schema version</Label>
        <Box sx={{ width: '12rem' }}>
          <Input id={`${id}-version`} value={definition.schemaVersion} aria-describedby={`${id}-hint`} onChange={(e) => onChange({ ...definition, schemaVersion: e.target.value })} />
        </Box>
        <Muted id={`${id}-hint`}>The server checks the schema when you create the app; afterwards the app’s builder checks it as you edit.</Muted>
      </Field>
      <SchemaBuilder ref={builder} definition={definition} onChange={onChange} decorate={(row) => <ProblemMarker problems={placed.byRow.get(row.pointer) ?? []} />} />
      {problems.length ? <ProblemSummary problems={problems} rows={rows} onSelect={(pointer) => builder.current?.select(pointer)} /> : null}
    </Stack>
  )
}

/**
 * Create (`app === null`) or edit an app (spec 008, US2; spec 013, US4 scenarios 1, 3): name and URL; a new app also
 * gets its schema, designed in the builder and created as revision 1. Editing never touches the schema.
 */
function AppForm({ app }: { readonly app: App | null }) {
  const api = useApi()
  const toast = useToast()
  const navigate = useNavigate()
  const id = useId()
  const [name, setName] = useState(app?.name ?? '')
  const [url, setUrl] = useState(app?.url ?? '')
  const [definition, setDefinition] = useState<Definition>(starterDefinition)
  const [problems, setProblems] = useState<readonly Problem[]>([])
  const [nameError, setNameError] = useState<string | null>(null)
  const [urlError, setUrlError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (inFlight.current) return
    const nameProblem = appNameProblem(name)
    const urlProblem = appUrlProblem(url)
    setNameError(nameProblem)
    setUrlError(urlProblem)
    setError(null)
    if (nameProblem || urlProblem) return
    const trimmed = { name: name.trim(), url: url.trim() }
    inFlight.current = true
    setBusy(true)
    try {
      if (!app) {
        const created = await api.apps.create({ ...trimmed, definition })
        toast.show(`App "${created.name}" created with schema ${created.schemaVersion}`)
        await navigate(appPath(created.id))
        return
      }
      const patch: AppPatch = {
        ...(trimmed.name === app.name ? {} : { name: trimmed.name }),
        ...(trimmed.url === app.url ? {} : { url: trimmed.url }),
      }
      const saved = Object.keys(patch).length ? await api.apps.update(app.id, patch) : app
      toast.show(`App "${saved.name}" saved`)
      await navigate(appPath(saved.id))
    } catch (e) {
      const failure = saveFailureOf(e)
      if (failure?.kind === 'definition-invalid') {
        setProblems([...failure.errors, ...failure.warnings])
        setError('The server refused the schema: fix the problems shown in the builder.')
      } else setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  const title = app ? `Edit app "${app.name}"` : 'New app'
  const backTo = app ? appPath(app.id) : APPS_PATH
  return (
    <Card aria-labelledby={`${id}-title`}>
      <Row>
        <CardTitle id={`${id}-title`}>{title}</CardTitle>
        <Box sx={{ ml: 'auto' }}>
          <Button asChild variant="outline" size="sm">
            <Link to={backTo}>{app ? 'Back to the app' : 'Back to apps'}</Link>
          </Button>
        </Box>
      </Row>
      {app ? <Muted>The schema is edited in the app’s schema builder, as versions.</Muted> : null}
      <Stack component="form" noValidate onSubmit={(e) => void save(e)} sx={{ gap: 1.5 }}>
        <Field>
          <Label htmlFor={`${id}-name`}>Name</Label>
          <Input
            id={`${id}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? `${id}-name-error` : undefined}
            autoComplete="off"
          />
          {nameError ? <ErrorText id={`${id}-name-error`}>{nameError}</ErrorText> : null}
        </Field>
        <Field>
          <Label htmlFor={`${id}-url`}>URL</Label>
          <Input
            id={`${id}-url`}
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            aria-invalid={urlError ? true : undefined}
            aria-describedby={urlError ? `${id}-url-error` : undefined}
            placeholder="https://example.org/"
            autoComplete="off"
          />
          {urlError ? <ErrorText id={`${id}-url-error`}>{urlError}</ErrorText> : null}
        </Field>
        {app ? null : (
          <NewAppSchema
            definition={definition}
            onChange={(next) => {
              setDefinition(next)
              setProblems([])
            }}
            problems={problems}
          />
        )}
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Row>
          <Button type="submit" aria-disabled={busy || undefined}>
            {app ? 'Save' : 'Create app'}
          </Button>
          {busy ? <Muted>Saving…</Muted> : null}
        </Row>
      </Stack>
    </Card>
  )
}

/** Loads the app on `/apps/:id/edit`. */
function LoadedAppForm({ id }: { readonly id: string }) {
  const api = useApi()
  const app = useAsync(() => api.apps.get(id), [api, id])
  if (app.status === 'error' && isMissing(app.error)) return <AppNotFound id={id} />
  if (app.status === 'error') {
    return <LoadFailure message={`Couldn't load the app: ${errorMessage(app.error)}`} onRetry={app.reload} />
  }
  if (app.status !== 'ready') return <LoadState />
  return <AppForm app={app.data} />
}

/** "Not found" for an app address that doesn't exist (US2 scenario 12). */
export function AppNotFound({ id }: { readonly id: string }) {
  return (
    <Card aria-labelledby="app-missing">
      <CardTitle id="app-missing">App not found</CardTitle>
      <Muted>There is no app with the id "{id}".</Muted>
      <RouterLink to={APPS_PATH}>Back to apps</RouterLink>
    </Card>
  )
}

/** `/apps/new` and `/apps/:id/edit` (admins; spec 008, US2). */
export function AppFormPage() {
  const { id } = useParams()
  return (
    <>
      <PageHeader title="Game library" />
      {id === undefined ? <AppForm app={null} /> : <LoadedAppForm key={id} id={id} />}
    </>
  )
}
