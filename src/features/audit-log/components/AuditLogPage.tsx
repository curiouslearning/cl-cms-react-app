import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useTheme } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

import { errorMessage, useApi, type AuditEntry, type Page } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { ErrorText } from '@/shared/ui/layout'
import { ListDetailLayout } from '@/shared/ui/list-detail'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'

import { daysReversed, DEFAULT_VIEW, isFiltered, pageAt, pageCount, parseView, queryOf, writeView, type AuditView } from '../model/auditParams'
import { AuditEntryDetail, type OpenRequest } from './AuditEntryDetail'
import { AuditFilterBar } from './AuditFilterBar'
import { AuditTable } from './AuditTable'

/** `/audit-log` (Git Issue 171, R-54): who changed what and when, for admins. Read only. */
export function AuditLogPage() {
  const api = useApi()
  const [params, setParams] = useSearchParams()
  const view = useMemo(() => parseView(params), [params])
  const show = (next: AuditView, replace = false) => setParams(writeView(next), { replace })

  const { person, record, from, to, page } = view
  const reversed = daysReversed(view)
  const list = useAsync(() => (reversed ? Promise.resolve(null) : api.auditLog.list(queryOf(view))), [api, person, record, from, to, page])
  const people = useAsync(() => api.users.list(), [api])
  // The last page stays on screen, marked busy, while the next one loads.
  const [latest, setLatest] = useState<Page<AuditEntry> | null>(null)
  if (list.status === 'ready' && list.data !== latest) setLatest(list.data)
  const [opened, setOpened] = useState<OpenRequest | null>(null)
  // Below `lg` the panel sits under the list, out of sight after a pick.
  const stacked = useMediaQuery(useTheme().breakpoints.down('lg'), { noSsr: true })
  const result = reversed || list.status === 'error' ? null : list.status === 'ready' ? list.data : latest

  // "First page", "Clear filters" and "Clear selection" go away once pressed: focus moves to the filters, not to the body.
  const filters = useRef<HTMLDivElement>(null)
  const showFromFilters = (next: AuditView) => {
    filters.current?.focus()
    show(next)
  }

  // Closing the open entry puts focus back where it was opened: its row's button.
  const close = (id: string) => {
    document.querySelector<HTMLElement>(`[data-audit-entry="${id}"]`)?.focus()
    show({ ...view, entry: null })
  }
  const entry = result?.items.find((e) => e.id === view.entry)

  return (
    <>
      <PageHeader title="Audit log" description="Every change made in the CMS: who made it, when and to which records. Entries are never edited or removed." />
      <AuditFilterBar
        groupRef={filters}
        view={view}
        people={people.status === 'ready' ? people.data : []}
        onChange={(change) => show({ ...view, ...change, page: 1, entry: null }, true)}
        summary={result ? `Showing ${String(result.items.length)} of ${String(result.total)} · Page ${String(pageAt(result.offset))} of ${String(pageCount(result.total))}` : null}
      />
      {people.status === 'error' ? (
        <Box sx={{ mb: 1.5 }}>
          <LoadFailure message={`Couldn't load the people: ${errorMessage(people.error)}`} onRetry={people.reload} />
        </Box>
      ) : null}
      {/* Escape closes the open entry from the list or the panel; the panel itself can have focus, to be scrolled. */}
      <Box
        onKeyDown={(event) => {
          if (event.key === 'Escape' && entry !== undefined) close(entry.id)
        }}
      >
        <ListDetailLayout
          detailLabel="Entry detail"
          list={
            <SectionCard title="Entries" padding="compact">
              <Box aria-busy={list.status === 'loading' || undefined}>
                {reversed ? (
                  <Box sx={{ py: 1.5 }}>
                    <ErrorText>The first day is after the last day. Change one of them.</ErrorText>
                  </Box>
                ) : list.status === 'error' ? (
                  <Stack sx={{ py: 1.5, gap: 1, alignItems: 'flex-start' }}>
                    <LoadFailure message={`Couldn't load the audit log: ${errorMessage(list.error)}`} onRetry={list.reload} />
                    {isFiltered(view) ? (
                      <Button variant="outline" size="sm" onClick={() => showFromFilters(DEFAULT_VIEW)}>
                        Clear filters
                      </Button>
                    ) : null}
                  </Stack>
                ) : result ? (
                  <AuditTable
                    result={result}
                    page={page}
                    loading={list.status === 'loading'}
                    onPage={(next) => show({ ...view, page: next, entry: null })}
                    filtered={isFiltered(view)}
                    onFirstPage={() => showFromFilters({ ...view, page: 1, entry: null })}
                    onClearFilters={() => showFromFilters(DEFAULT_VIEW)}
                    selectedId={view.entry}
                    onSelect={(id, byKeyboard) => {
                      setOpened({ id, focus: byKeyboard, scroll: stacked })
                      // Picked again, it is the same address: no second step for Back.
                      show({ ...view, entry: id }, id === view.entry)
                    }}
                  />
                ) : (
                  <LoadState />
                )}
              </Box>
            </SectionCard>
          }
          detail={
            view.entry !== null && list.status === 'loading' && entry === undefined ? (
              <LoadState />
            ) : (
              <AuditEntryDetail
                entryId={result === null ? null : view.entry}
                entry={entry}
                opened={opened}
                onShown={() => setOpened(null)}
                onClose={close}
                onClear={() => showFromFilters({ ...view, entry: null })}
              />
            )
          }
        />
      </Box>
    </>
  )
}
