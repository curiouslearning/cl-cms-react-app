import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useRef, useState, type ReactNode } from 'react'
import { Link as RouterDomLink, useNavigate, useParams } from 'react-router'

import { isAdmin, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type App } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { fmtTime } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ErrorText, Row } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import { appEditPath, appSchemaImportPath, appSchemaPath, appSchemaVersionPath, appSchemaVersionsPath, APPS_PATH, hasNoSchema, isMissing } from '../model/appRules'
import { AppNotFound } from './AppFormPage'
import { ContentsTable } from './ContentsTable'
import { EngineLinkCard } from './EngineLinkCard'
import { SchemaViewer } from './SchemaViewer'

function Detail({ term, children }: { readonly term: string; readonly children: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '10rem 1fr' }, gap: { xs: 0, sm: 1 } }}>
      <Typography component="dt" variant="body2" color="textSecondary">
        {term}
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
        {children}
      </Typography>
    </Box>
  )
}

type Busy = 'deleting' | null

/** The app's facts and, for admins, Edit, Edit schema and Delete (spec 008, US3; spec 013, US4 scenario 2). */
function AppInfo({ app }: { readonly app: App }) {
  const api = useApi()
  const user = useCurrentUser()
  const confirm = useConfirm()
  const toast = useToast()
  const navigate = useNavigate()
  const id = useId()
  const admin = isAdmin(user.role)
  const [busy, setBusy] = useState<Busy>(null)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)

  const run = async (kind: Exclude<Busy, null>, action: () => Promise<void>) => {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(kind)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }

  const remove = async () => {
    if (inFlight.current) return
    const ok = await confirm({
      title: `Delete app "${app.name}"?`,
      description: 'Its schema versions are deleted with it. An app that still has contents cannot be deleted.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    await run('deleting', async () => {
      await api.apps.remove(app.id)
      toast.show(`App "${app.name}" deleted`)
      await navigate(APPS_PATH)
    })
  }

  return (
    <Card aria-labelledby={`${id}-title`}>
      <Row>
        <CardTitle id={`${id}-title`}>{app.name}</CardTitle>
        <Box sx={{ ml: 'auto' }}>
          <Row>
            {admin ? (
              <>
                <Button asChild variant="outline" size="sm">
                  <RouterDomLink to={appEditPath(app.id)}>Edit</RouterDomLink>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <RouterDomLink to={appSchemaPath(app.id)}>Edit schema</RouterDomLink>
                </Button>
                <Button variant="destructive" size="sm" aria-disabled={busy !== null || undefined} onClick={() => void remove()}>
                  {busy === 'deleting' ? 'Deleting…' : 'Delete'}
                </Button>
              </>
            ) : null}
            <Button asChild variant="outline" size="sm">
              <RouterDomLink to={appSchemaVersionsPath(app.id)}>Schema versions</RouterDomLink>
            </Button>
            <Button asChild variant="outline" size="sm">
              <RouterDomLink to={APPS_PATH}>Back to apps</RouterDomLink>
            </Button>
          </Row>
        </Box>
      </Row>
      <Stack component="dl" sx={{ m: 0, gap: 0.75 }}>
        <Detail term="URL">
          <Link href={app.url} target="_blank" rel="noopener noreferrer">
            {app.url}
          </Link>
        </Detail>
        <Detail term="Schema version">
          {app.schemaRevision === null ? (hasNoSchema(app) ? 'None yet' : 'Needs import') : `${app.schemaVersion} (revision ${String(app.schemaRevision)}, active)`}
        </Detail>
        {app.latestSchemaRevision !== null && app.latestSchemaRevision !== app.schemaRevision ? (
          <Detail term="Latest revision">
            <RouterDomLink to={appSchemaVersionPath(app.id, app.latestSchemaRevision)}>Revision {app.latestSchemaRevision}</RouterDomLink> is saved but not active.
          </Detail>
        ) : null}
        <Detail term="Updated">
          <LocalTime value={app.updatedAt} />
        </Detail>
      </Stack>
      {hasNoSchema(app) ? (
        <Stack role="note" sx={{ gap: 0.5 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            This app has no schema yet.
          </Typography>
          <Typography variant="body2">
            {admin
              ? 'Build its first version in the schema builder, or import a JSON Schema. Contents can be added once it has one.'
              : 'An admin has to build or import its first version before contents can be added.'}
          </Typography>
          {admin ? (
            <Row>
              <Button asChild size="sm">
                <RouterDomLink to={appSchemaPath(app.id)}>Build the first version</RouterDomLink>
              </Button>
              <Button asChild variant="outline" size="sm">
                <RouterDomLink to={appSchemaImportPath(app.id)}>Import a JSON Schema</RouterDomLink>
              </Button>
            </Row>
          ) : null}
        </Stack>
      ) : app.schemaStatus === 'needs-import' ? (
        <Stack role="note" sx={{ gap: 0.5 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            This app needs an import: its stored schema could not become a version.
          </Typography>
          {app.schemaProblems.map((problem, i) => (
            <Typography key={i} variant="body2">
              {problem.message}
            </Typography>
          ))}
          {admin ? (
            <Row>
              <Button asChild size="sm">
                <RouterDomLink to={appSchemaPath(app.id)}>Import a schema in the builder</RouterDomLink>
              </Button>
            </Row>
          ) : null}
        </Stack>
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Card>
  )
}

/**
 * Git Issue 119: a read-only note, for every role, that the latest engine upload proposed a schema an admin has yet to
 * save or dismiss; admins get the link to the builder, where it is opened and saved. Read again when the app's engine
 * changes (the API ignores a proposal from another engine); nothing when there is none or it can't be read.
 */
function ProposalNotice({ app }: { readonly app: App }) {
  const api = useApi()
  const admin = isAdmin(useCurrentUser().role)
  const proposal = useAsync(() => api.schemas.proposal(app.id).catch(() => null), [api, app.id, app.engineSlug])
  if (proposal.status !== 'ready' || proposal.data === null) return null
  const { definition, engineSlug, uploadedBy, createdAt } = proposal.data
  return (
    <Card>
      <Stack role="note" aria-label="Proposed schema" sx={{ gap: 0.5 }}>
        <Typography variant="body2">
          A proposed schema from the latest engine upload is waiting for an admin: version {definition.schemaVersion}, from an upload of {engineSlug} by {uploadedBy} on{' '}
          {fmtTime(createdAt)}.
        </Typography>
        {admin ? (
          <Row>
            <Button asChild size="sm">
              <RouterDomLink to={appSchemaPath(app.id)}>Open the proposal</RouterDomLink>
            </Button>
          </Row>
        ) : null}
      </Stack>
    </Card>
  )
}

/** Everything on an app's page once it is loaded. */
function AppDetail({ app, onChange }: { readonly app: App; readonly onChange: (app: App) => void }) {
  return (
    <Stack sx={{ gap: 2 }}>
      <AppInfo app={app} />
      <ProposalNotice app={app} />
      <EngineLinkCard app={app} onChange={onChange} />
      <ContentsTable app={app} />
      <SchemaViewer app={app} />
    </Stack>
  )
}

/** `/apps/:id`: an app, its schema and its contents (spec 008, US3–US5). */
export function AppDetailPage() {
  const { id = '' } = useParams()
  const api = useApi()
  const app = useAsync(() => api.apps.get(id), [api, id])
  let body: ReactNode
  if (app.status === 'error' && isMissing(app.error)) body = <AppNotFound id={id} />
  else if (app.status === 'error') {
    body = <LoadFailure message={`Couldn't load the app: ${errorMessage(app.error)}`} onRetry={app.reload} />
  } else if (app.status === 'ready') body = <AppDetail app={app.data} onChange={(next) => app.setData(() => next)} />
  else body = <LoadState />
  return (
    <>
      <PageHeader title="Game library" />
      {body}
    </>
  )
}
