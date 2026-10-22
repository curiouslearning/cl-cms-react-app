import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useRef, useState, type ReactNode } from 'react'
import { Link as RouterDomLink, useNavigate, useParams } from 'react-router'

import { isAdmin, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type App } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ErrorText, Row } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import { appEditPath, appSchemaPath, appSchemaVersionsPath, APPS_PATH, isMissing } from '../model/appRules'
import { AppNotFound } from './AppFormPage'
import { ContentsTable } from './ContentsTable'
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

type Busy = 'reloading' | 'deleting' | null

/** The app's facts and, for admins, Edit, Reload schema and Delete (spec 008, US3; US2 scenarios 10–11). */
function AppInfo({ app, onChange }: { readonly app: App; readonly onChange: (app: App) => void }) {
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

  const reload = () =>
    run('reloading', async () => {
      const reloaded = await api.apps.reloadSchema(app.id)
      onChange(reloaded)
      toast.show(`Schema reloaded: version ${reloaded.schemaVersion}`)
    })

  const remove = async () => {
    if (inFlight.current) return
    const ok = await confirm({
      title: `Delete app "${app.name}"?`,
      description: 'Its saved schema is deleted with it. An app that still has contents cannot be deleted.',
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
                <Button variant="outline" size="sm" aria-disabled={busy !== null || undefined} onClick={() => void reload()}>
                  {busy === 'reloading' ? 'Reloading schema…' : 'Reload schema'}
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
        <Detail term="Schema version">{app.schemaVersion}</Detail>
        <Detail term="Schema address">{app.schemaUrl}</Detail>
        <Detail term="Schema source">
          {app.schemaFetchedAt === null ? (
            'Uploaded as a file'
          ) : (
            <>
              Loaded from the app <LocalTime value={app.schemaFetchedAt} />
            </>
          )}
        </Detail>
        <Detail term="Updated">
          <LocalTime value={app.updatedAt} />
        </Detail>
      </Stack>
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Card>
  )
}

/** Everything on an app's page once it is loaded. */
function AppDetail({ app, onChange }: { readonly app: App; readonly onChange: (app: App) => void }) {
  return (
    <Stack sx={{ gap: 2 }}>
      <AppInfo app={app} onChange={onChange} />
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
      <PageHeader title="Apps" />
      {body}
    </>
  )
}
