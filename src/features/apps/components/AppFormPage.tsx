import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useId, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { errorMessage, isNotFound, useApi, type App, type AppPatch } from '@/shared/api'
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

import {
  appNameProblem,
  appPath,
  appUrlProblem,
  APPS_PATH,
  type SchemaReading,
  type SchemaSource,
} from '../model/appRules'
import { SchemaSourceField } from './SchemaSourceField'

const FILE_REQUIRED = 'Choose a schema file.'

/** The toast after a save, naming the resulting schema version and where it came from. */
function savedMessage(app: App, created: boolean, source: SchemaSource): string {
  const what = `App "${app.name}" ${created ? 'created' : 'saved'}`
  switch (source) {
    case 'app':
      return `${what}, schema ${app.schemaVersion} loaded from the app`
    case 'file':
      return `${what}, schema ${app.schemaVersion} from the file`
    case 'keep':
      return what
    default: {
      const exhaustive: never = source
      return exhaustive
    }
  }
}

/**
 * Create (`app === null`) or edit an app (spec 008, US2; contract v2): name, URL, and where the schema comes from.
 * "Load from the app" sends no schema on create (the API loads it); on edit it saves the changes, then reloads the
 * schema, and a reload failure keeps the saved changes (research R17).
 */
function AppForm({ app }: { readonly app: App | null }) {
  const api = useApi()
  const toast = useToast()
  const navigate = useNavigate()
  const id = useId()
  // The app as last saved: after a reload failure, a second save compares against it.
  const [base, setBase] = useState(app)
  const [name, setName] = useState(app?.name ?? '')
  const [url, setUrl] = useState(app?.url ?? '')
  const [source, setSource] = useState<SchemaSource>('app')
  const [reading, setReading] = useState<SchemaReading | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)
  const [urlError, setUrlError] = useState<string | null>(null)
  const [missingFile, setMissingFile] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (inFlight.current) return
    const nameProblem = appNameProblem(name)
    const urlProblem = appUrlProblem(url)
    const fileProblem = source === 'file' && reading === null ? FILE_REQUIRED : null
    setNameError(nameProblem)
    setUrlError(urlProblem)
    setMissingFile(fileProblem)
    setError(null)
    if (nameProblem || urlProblem || fileProblem || (source === 'file' && reading?.ok === false)) return
    const uploaded = source === 'file' && reading?.ok ? { schema: reading.schema } : {}
    const trimmed = { name: name.trim(), url: url.trim() }
    inFlight.current = true
    setBusy(true)
    try {
      if (!base) {
        const created = await api.apps.create({ ...trimmed, ...uploaded })
        toast.show(savedMessage(created, true, source))
        await navigate(appPath(created.id))
        return
      }
      const patch: AppPatch = {
        ...(trimmed.name === base.name ? {} : { name: trimmed.name }),
        ...(trimmed.url === base.url ? {} : { url: trimmed.url }),
        ...uploaded,
      }
      const changed = Object.keys(patch).length > 0
      let saved = changed ? await api.apps.update(base.id, patch) : base
      setBase(saved)
      if (source === 'app') {
        try {
          saved = await api.apps.reloadSchema(base.id)
        } catch (e) {
          setError(
            `${changed ? 'Saved your changes, but the' : 'The'} schema couldn't be loaded: ${errorMessage(e)} ` +
              `The app keeps schema ${saved.schemaVersion}.`,
          )
          return
        }
      }
      toast.show(savedMessage(saved, false, source))
      await navigate(appPath(saved.id))
    } catch (e) {
      setError(errorMessage(e))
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
      {base ? <Muted>Current schema version: {base.schemaVersion}</Muted> : null}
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
        <SchemaSourceField
          source={source}
          onSourceChange={(next) => {
            setSource(next)
            setMissingFile(null)
          }}
          url={url}
          currentVersion={base?.schemaVersion ?? null}
          reading={reading}
          onRead={(next) => {
            setReading(next)
            setMissingFile(null)
          }}
          missingFile={missingFile}
        />
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Row>
          <Button type="submit" aria-disabled={busy || undefined}>
            {app ? 'Save' : 'Create app'}
          </Button>
          {busy ? <Muted>{source === 'app' ? 'Saving and loading the schema…' : 'Saving…'}</Muted> : null}
        </Row>
      </Stack>
    </Card>
  )
}

/** Loads the app on `/apps/:id/edit`. */
function LoadedAppForm({ id }: { readonly id: string }) {
  const api = useApi()
  const app = useAsync(() => api.apps.get(id), [api, id])
  if (app.status === 'error' && isNotFound(app.error)) return <AppNotFound id={id} />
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
      <PageHeader title="Apps" />
      {id === undefined ? <AppForm app={null} /> : <LoadedAppForm key={id} id={id} />}
    </>
  )
}
