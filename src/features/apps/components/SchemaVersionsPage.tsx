import { useId, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'

import { isAdmin, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type App, type SchemaVersionSummary } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { appPath, appSchemaPath, appSchemaVersionPath, isMissing } from '../model/appRules'
import { sourceText } from '../model/versions'
import { ActivationHistory } from '../versions/ActivationHistory'
import { AppNotFound } from './AppFormPage'
import { VersionBadges } from './versionFacts'

function VersionsTable({ app, versions }: { readonly app: App; readonly versions: readonly SchemaVersionSummary[] }) {
  const id = useId()
  const admin = isAdmin(useCurrentUser().role)
  return (
    <Card aria-labelledby={`${id}-title`}>
      <Row>
        <CardTitle id={`${id}-title`}>Schema versions of {app.name}</CardTitle>
        <Row>
          {admin ? (
            <Button asChild variant="outline" size="sm">
              <Link to={appSchemaPath(app.id)}>Edit schema</Link>
            </Button>
          ) : null}
          <Button asChild variant="outline" size="sm">
            <Link to={appPath(app.id)}>Back to app</Link>
          </Button>
        </Row>
      </Row>
      <Muted>The active version is the one in use: the content form and what the app receives. Saving a new version does not change it; an admin activates a version.</Muted>
      {versions.length === 0 ? (
        <Muted>This app has no schema version yet.</Muted>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Revision</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Saved</TableHead>
              <TableHead>Contents with a version</TableHead>
              <TableHead>Contents without</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {versions.map((v) => (
              <TableRow key={v.id}>
                <TableCell>
                  <RouterLink to={appSchemaVersionPath(app.id, v.revision)} underline="hover" aria-label={`Revision ${String(v.revision)}, version ${v.schemaVersion}`}>
                    Revision {v.revision}
                  </RouterLink>
                </TableCell>
                <TableCell>
                  <Row gap={0.5}>
                    {v.schemaVersion}
                    <VersionBadges version={v} />
                  </Row>
                </TableCell>
                <TableCell>{sourceText(v)}</TableCell>
                <TableCell>
                  <LocalTime value={v.createdAt} /> by {v.createdBy}
                </TableCell>
                <TableCell>{v.contentCount}</TableCell>
                <TableCell>{v.missingContentCount}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  )
}

/** `/apps/:id/schema/versions`: every schema version of an app, newest first (spec 013, US2 scenario 9). */
export function SchemaVersionsPage() {
  const { id = '' } = useParams()
  const api = useApi()
  const loaded = useAsync(async () => {
    const [app, versions] = await Promise.all([api.apps.get(id), api.schemas.versions(id)])
    return { app, versions }
  }, [api, id])
  let body: ReactNode
  if (loaded.status === 'error' && isMissing(loaded.error)) body = <AppNotFound id={id} />
  else if (loaded.status === 'error') body = <LoadFailure message={`Couldn't load the versions: ${errorMessage(loaded.error)}`} onRetry={loaded.reload} />
  else if (loaded.status === 'ready') {
    body = (
      <>
        <VersionsTable app={loaded.data.app} versions={loaded.data.versions} />
        <ActivationHistory appId={loaded.data.app.id} />
      </>
    )
  } else body = <LoadState />
  return (
    <>
      <PageHeader title="Game library" />
      {body}
    </>
  )
}
