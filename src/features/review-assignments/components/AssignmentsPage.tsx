import Box from '@mui/material/Box'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, REVIEW_ASSIGNMENT_STATES, useApi, type ReviewAssignment } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { Button } from '@/shared/ui/button'
import { FilterBar } from '@/shared/ui/filter-bar'
import { Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { PAGE_SIZE, parseView, writeView, type AssignmentsView } from '../model/assignmentParams'
import { progressText, STATE_LABELS, STATE_TONES } from '../model/assignmentWords'
import { JUST_MADE } from '../model/justMade'
import { NewAssignmentDialog } from './NewAssignmentDialog'

/** `/review-assignments` (Git Issue 62, R-65): who reviews what by when, the reader's own first, what is late on top. */
export function AssignmentsPage() {
  const api = useApi()
  const editable = canEdit(useCurrentUser().role)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const view = parseView(params, editable)
  const { mine, state, language, page } = view
  const show = (change: Partial<AssignmentsView>) => setParams(writeView({ ...view, page: 1, ...change }, editable), { replace: true })

  const names = useLanguageNames()
  const languages = names.status === 'ready' ? names.data : null
  const list = useAsync(
    () =>
      api.reviewAssignments.list({
        ...(mine ? { reviewer: 'me' } : {}),
        ...(state === null ? {} : { state }),
        ...(language === null ? {} : { language }),
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      }),
    [api, mine, state, language, page],
  )
  const [creating, setCreating] = useState(false)

  // The list may have become shorter: go to the page that is now the last.
  const lastPage = list.status === 'ready' ? Math.max(1, Math.ceil(list.data.total / PAGE_SIZE)) : null
  const tooFar = lastPage !== null && page > lastPage
  useEffect(() => {
    if (tooFar) setParams(writeView({ mine, state, language, page: lastPage }, editable), { replace: true })
  }, [tooFar, setParams, mine, state, language, lastPage, editable])

  const filtered = state !== null || language !== null
  return (
    <>
      <PageHeader
        title="Review assignments"
        description="Who checks which letters, syllables, words and sentences, and by when. An answer sets the review status in the library; the apps get the same files."
        actions={editable ? <Button onClick={() => setCreating(true)}>New assignment</Button> : undefined}
      />
      {editable ? (
        <NewAssignmentDialog open={creating} onClose={() => setCreating(false)} onCreated={({ id }) => void navigate(`/review-assignments/${encodeURIComponent(id)}`, { state: JUST_MADE })} />
      ) : (
        <Box sx={{ mb: 1.5 }}>
          <Muted>Contributors have read-only access to review assignments.</Muted>
        </Box>
      )}
      <FilterBar
        summary={
          // In the page from the start and emptied while a view loads, so a screen reader hears each new count.
          <span role="status">
            {list.status === 'ready' && !tooFar
              ? `Showing ${String(list.data.items.length)} of ${String(list.data.total)}${lastPage !== null && lastPage > 1 ? ` · Page ${String(page)} of ${String(lastPage)}` : ''}`
              : null}
          </span>
        }
      >
        {editable ? (
          <NativeSelect compact aria-label="Assigned to" value={mine ? 'me' : 'everyone'} onChange={(e) => show({ mine: e.target.value === 'me' })}>
            <option value="me">Assigned to me</option>
            <option value="everyone">Assigned to anyone</option>
          </NativeSelect>
        ) : null}
        <NativeSelect compact aria-label="State" value={state ?? ''} onChange={(e) => show({ state: REVIEW_ASSIGNMENT_STATES.find((s) => s === e.target.value) ?? null })}>
          <option value="">Any state</option>
          {REVIEW_ASSIGNMENT_STATES.map((s) => (
            <option key={s} value={s}>
              {STATE_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect compact aria-label="Language" value={language ?? ''} onChange={(e) => show({ language: e.target.value || null })}>
          <option value="">Any language</option>
          {[...(languages ?? [])].map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
          {language !== null && !languages?.has(language) ? <option value={language}>{language}</option> : null}
        </NativeSelect>
      </FilterBar>
      <SectionCard title={mine ? 'Assigned to me' : 'All assignments'} padding="compact">
        {list.status === 'loading' || tooFar ? (
          <LoadState />
        ) : list.status === 'error' ? (
          <LoadFailure message={`Couldn't load the review assignments: ${errorMessage(list.error)}`} onRetry={list.reload} retryLabel="Try again: load the review assignments" />
        ) : list.data.items.length > 0 ? (
          <AssignmentTable assignments={list.data.items} names={languages} people={editable} />
        ) : (
          <Row>
            <Muted>{filtered ? 'No assignment matches these filters.' : mine ? 'Nothing is assigned to you.' : 'There are no review assignments yet.'}</Muted>
            {filtered ? (
              <Button variant="outline" size="sm" onClick={() => show({ state: null, language: null })}>
                Clear filters
              </Button>
            ) : mine ? (
              <Button variant="outline" size="sm" onClick={() => show({ mine: false })}>
                Show everyone&apos;s
              </Button>
            ) : null}
          </Row>
        )}
        {lastPage !== null && lastPage > 1 ? (
          <Box component="nav" aria-label="Pages" sx={{ py: 1 }}>
            <Row>
              <Button variant="outline" size="sm" aria-disabled={page === 1 || undefined} onClick={() => (page === 1 ? undefined : show({ page: page - 1 }))}>
                Previous
              </Button>
              <Button variant="outline" size="sm" aria-disabled={page >= lastPage || undefined} onClick={() => (page >= lastPage ? undefined : show({ page: page + 1 }))}>
                Next
              </Button>
            </Row>
          </Box>
        ) : null}
      </SectionCard>
    </>
  )
}

function AssignmentTable({
  assignments,
  names,
  people,
}: {
  readonly assignments: readonly ReviewAssignment[]
  readonly names: ReadonlyMap<string, string> | null
  /** The reader sees who reviews (editors). */
  readonly people: boolean
}) {
  return (
    <Table label="Review assignments">
      <TableHeader>
        <TableRow>
          <TableHead>Assignment</TableHead>
          <TableHead>State</TableHead>
          <TableHead>Due</TableHead>
          <TableHead>Progress</TableHead>
          <TableHead>Language</TableHead>
          {people ? <TableHead>Reviewer</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {assignments.map(({ id, title, state, dueOn, progress, language, reviewer }) => (
          <TableRow key={id}>
            <TableCell rowHeader>
              <RouterLink to={`/review-assignments/${encodeURIComponent(id)}`} underline="hover">
                {title}
              </RouterLink>
            </TableCell>
            <TableCell>
              <StatusChip tone={STATE_TONES[state]}>{STATE_LABELS[state]}</StatusChip>
            </TableCell>
            <TableCell>
              <Box component="time" dateTime={dueOn} sx={{ whiteSpace: 'nowrap' }}>
                {dueOn}
              </Box>
            </TableCell>
            <TableCell>{progressText(progress)}</TableCell>
            <TableCell>{languageNameOf(names, language)}</TableCell>
            {people ? (
              <TableCell>
                {reviewer === null ? (
                  <Muted>Not known</Muted>
                ) : (
                  <>
                    {reviewer.email}
                    {reviewer.canReview ? null : <Muted>Can no longer review</Muted>}
                  </>
                )}
              </TableCell>
            ) : null}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
