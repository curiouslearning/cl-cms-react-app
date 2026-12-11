import { Link, useNavigate } from 'react-router'

import { isAdmin, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { appPath, NEW_APP_PATH } from '../model/appRules'

/** `/apps`: every app the CMS manages, sorted by name (spec 008, US1). */
export function AppListPage() {
  const api = useApi()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const result = useAsync(() => api.apps.list(), [api])
  const admin = isAdmin(user.role)

  return (
    <>
      <PageHeader title="Game library" />
      <Card aria-labelledby="apps-title">
        <CardTitle id="apps-title">All apps</CardTitle>
        {admin ? (
          <Row>
            <Button asChild>
              <Link to={NEW_APP_PATH}>New app</Link>
            </Button>
          </Row>
        ) : null}
        {result.status === 'ready' ? (
          result.data.length === 0 ? (
            <Muted>No apps yet{admin ? ' — register one with "New app".' : '.'}</Muted>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead>Schema version</TableHead>
                  <TableHead>Engine</TableHead>
                  <TableHead>Contents</TableHead>
                  <TableHead>Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.data.map((app) => (
                  <TableRow key={app.id} onActivate={() => void navigate(appPath(app.id))}>
                    <TableCell>
                      <RouterLink to={appPath(app.id)} underline="hover">
                        {app.name}
                      </RouterLink>
                    </TableCell>
                    <TableCell>{app.url}</TableCell>
                    <TableCell>
                      <Row gap={0.5}>
                        {app.schemaRevision === null ? null : app.schemaVersion}
                        {app.schemaStatus === 'needs-import' ? <Badge variant="warning">Needs import</Badge> : null}
                      </Row>
                    </TableCell>
                    {/* Spec 053: the engine whose gameplay data schema the app holds. */}
                    <TableCell>{app.engineSlug ?? <Muted>Not linked</Muted>}</TableCell>
                    <TableCell>{app.contentCount}</TableCell>
                    <TableCell>
                      <LocalTime value={app.updatedAt} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )
        ) : result.status === 'error' ? (
          <LoadFailure message={errorMessage(result.error)} onRetry={result.reload} retryLabel="Try again to load the apps" />
        ) : (
          <LoadState />
        )}
      </Card>
    </>
  )
}
