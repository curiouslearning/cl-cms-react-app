import Box from '@mui/material/Box'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

import { errorMessage, useApi, type AuditEntry, type Page } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'

import { pageCount, parseView, queryOf, writeView, type AuditView } from '../model/auditParams'
import { AuditTable } from './AuditTable'

/** `/audit-log` (Git Issue 171, R-54): who changed what and when, for admins. Read only. */
export function AuditLogPage() {
  const api = useApi()
  const [params, setParams] = useSearchParams()
  const view = useMemo(() => parseView(params), [params])
  const show = (next: AuditView) => setParams(writeView(next))

  const { page } = view
  const list = useAsync(() => api.auditLog.list(queryOf(view)), [api, page])
  // The last page stays on screen, marked busy, while the next one loads.
  const [latest, setLatest] = useState<Page<AuditEntry> | null>(null)
  if (list.status === 'ready' && list.data !== latest) setLatest(list.data)
  const result = list.status === 'ready' ? list.data : list.status === 'loading' ? latest : null

  return (
    <>
      <PageHeader title="Audit log" description="Every change made in the CMS: who made it, when and to which records. Entries are never edited or removed." />
      <SectionCard
        title="Entries"
        padding="compact"
        action={
          result ? (
            <span role="status">{`Showing ${String(result.items.length)} of ${String(result.total)} · Page ${String(page)} of ${String(pageCount(result.total))}`}</span>
          ) : null
        }
      >
        <Box aria-busy={list.status === 'loading' || undefined}>
          {list.status === 'error' ? (
            <Box sx={{ py: 1.5 }}>
              <LoadFailure message={`Couldn't load the audit log: ${errorMessage(list.error)}`} onRetry={list.reload} />
            </Box>
          ) : result ? (
            <AuditTable result={result} page={page} onPage={(next) => show({ ...view, page: next, entry: null })} />
          ) : (
            <LoadState />
          )}
        </Box>
      </SectionCard>
    </>
  )
}
