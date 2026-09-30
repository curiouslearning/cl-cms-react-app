import { Link } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type ManifestSummary } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { fmtShortTime } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { isProtected, summaryStatus } from '../model/manifestModel'

function StatusBadges({ summary }: { readonly summary: ManifestSummary }) {
  const status = summaryStatus(summary)
  if (status.kind === 'ok') return <Badge variant="success">ok</Badge>
  return (
    <span className="flex gap-1">
      {status.broken ? <Badge variant="destructive">{status.broken} broken</Badge> : null}
      {status.dev ? <Badge variant="warning">{status.dev} dev</Badge> : null}
    </span>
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
          <Button asChild className="self-start justify-self-start">
            <Link to="/manifests/new">New manifest</Link>
          </Button>
        ) : (
          <p className="text-muted-foreground text-sm">Contributors have read-only access to manifests.</p>
        )}
        {result.status === 'ready' ? (
          result.data.length === 0 ? (
            <p className="text-muted-foreground text-sm">No manifests yet — create one with "New manifest".</p>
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
                      <span className="flex items-center gap-2">
                        <Link to={`/manifests/${encodeURIComponent(m.id)}`} className="font-medium underline-offset-4 hover:underline">
                          {m.name}
                        </Link>
                        {isProtected(m) ? (
                          <Badge variant="outline" title="Protected: cannot be edited or deleted">
                            protected
                          </Badge>
                        ) : null}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        {m.type}
                        {m.devOnly ? <Badge variant="warning">dev-only</Badge> : null}
                      </span>
                    </TableCell>
                    <TableCell>{m.langCode ?? '—'}</TableCell>
                    <TableCell>{m.entryCount}</TableCell>
                    <TableCell>
                      <StatusBadges summary={m} />
                    </TableCell>
                    <TableCell>{m.enabled ? 'yes' : <span className="text-muted-foreground">no</span>}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {fmtShortTime(m.updatedAt)}
                      {m.updatedBy ? ` · ${m.updatedBy}` : ''}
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
