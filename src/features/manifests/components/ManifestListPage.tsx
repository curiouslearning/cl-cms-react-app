import { Link } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type ManifestSummary } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted, Row } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { RouterLink } from '@/shared/ui/link'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { isProtected, summaryStatus } from '../model/manifestModel'

function StatusBadges({ summary }: { readonly summary: ManifestSummary }) {
  const status = summaryStatus(summary)
  if (status.kind === 'ok') return <Badge variant="success">ok</Badge>
  return (
    <Row gap={0.5}>
      {status.broken ? <Badge variant="destructive">{status.broken} broken</Badge> : null}
      {status.dev ? <Badge variant="warning">{status.dev} dev</Badge> : null}
    </Row>
  )
}

export function ManifestListPage() {
  const api = useApi()
  const user = useCurrentUser()
  const result = useAsync(() => api.manifests.list(), [api])

  return (
    <>
      <PageHeader title="Manifests" />
      <Card aria-labelledby="manifests-title">
        <CardTitle id="manifests-title">All manifests</CardTitle>
        {canEdit(user.role) ? (
          <Row>
            <Button asChild>
              <Link to="/manifests/new">New manifest</Link>
            </Button>
          </Row>
        ) : (
          <Muted>Contributors have read-only access to manifests.</Muted>
        )}
        {result.status === 'ready' ? (
          result.data.length === 0 ? (
            <Muted>No manifests yet — create one with "New manifest".</Muted>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Language</TableHead>
                  <TableHead>Entries</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Enabled</TableHead>
                  <TableHead>Last edited</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.data.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>
                      <Row>
                        <RouterLink to={`/manifests/${encodeURIComponent(m.id)}`} underline="hover">
                          {m.name}
                        </RouterLink>
                        {isProtected(m) ? (
                          <Badge variant="outline" title="Protected: cannot be edited or deleted">
                            protected
                          </Badge>
                        ) : null}
                      </Row>
                    </TableCell>
                    <TableCell>
                      <Row>
                        {m.type}
                        {m.devOnly ? <Badge variant="warning">dev-only</Badge> : null}
                      </Row>
                    </TableCell>
                    <TableCell>{m.langCode ?? '—'}</TableCell>
                    <TableCell>{m.entryCount}</TableCell>
                    <TableCell>
                      <StatusBadges summary={m} />
                    </TableCell>
                    <TableCell>{m.enabled ? 'yes' : <Muted>no</Muted>}</TableCell>
                    <TableCell>
                      <Muted>
                        <LocalTime value={m.updatedAt} />
                        {m.updatedBy ? ` · ${m.updatedBy}` : ''}
                      </Muted>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )
        ) : (
          <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
        )}
      </Card>
    </>
  )
}
