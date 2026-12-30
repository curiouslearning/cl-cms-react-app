import Box from '@mui/material/Box'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { LanguageSelector, RequireLanguage } from '@/features/current-language'
import { ApiError, errorMessage, RECORDED_TYPES, useApi, type Language, type RecordingWorklist, type WorklistToCreate } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { FilterBar } from '@/shared/ui/filter-bar'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'

import { upToLabel } from '../model/toCreate'
import { DEFAULT_VIEW, KINDS, PAGE_SIZE, parseView, writeView, type WorklistView } from '../model/worklistParams'
import { UploadRecordingDialog, type MissingRecording } from './UploadRecordingDialog'
import { WorklistGames } from './WorklistGames'
import { WorklistTable } from './WorklistTable'

// The library's own "Add" dialog, in the library's chunk, loads when it is first opened; the section's error boundary covers it.
const AddAssetDialog = lazy(() => import('@/features/library').then((m) => ({ default: m.AddAssetDialog })))

/** `/library/worklist` (Git Issue 41): what still needs a recording in the current language, what a game needs first. */
export function WorklistPage() {
  return (
    <>
      <PageHeader
        eyebrow={<LanguageSelector />}
        title="Recording worklist"
        description="The letters, syllables, words and sentences that still need a recording, those a game needs first. A letter stays until each of its sounds is recorded."
        actions={<RouterLink to="/library">Back to the library</RouterLink>}
      />
      <RequireLanguage>{(language) => <Worklist language={language} />}</RequireLanguage>
    </>
  )
}

function Worklist({ language }: { readonly language: Language }) {
  const api = useApi()
  const editable = canEdit(useCurrentUser().role)
  const [params, setParams] = useSearchParams()
  const show = useCallback((next: WorklistView) => setParams(writeView(next), { replace: true }), [setParams])

  // Another language: the whole list, as a game belongs to one language. Until the address says so the view is derived as
  // such, so no request goes out with the old filters. The first render keeps what the link says.
  const [shownFor, setShownFor] = useState(language.code)
  const switched = shownFor !== language.code
  const urlIsDefault = writeView(parseView(params)).toString() === ''
  const { type, neededBy, page } = switched ? DEFAULT_VIEW : parseView(params)
  if (switched && urlIsDefault) setShownFor(language.code)
  useEffect(() => {
    if (switched && !urlIsDefault) show(DEFAULT_VIEW)
  }, [switched, urlIsDefault, show])

  const list = useAsync(
    () =>
      api.library.worklist(language.code, {
        ...(type === null ? {} : { type }),
        ...(neededBy === null ? {} : { neededBy }),
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      }),
    [api, language.code, type, neededBy, page],
  )
  // The language's last answer: the filters and the games stay in place while the next one loads, and the page buttons
  // while another page of the same view does.
  const [kept, setKept] = useState<(Pick<WorklistView, 'type' | 'neededBy'> & { readonly answer: RecordingWorklist }) | null>(null)
  if (list.status === 'ready' && kept?.answer !== list.data) setKept({ type, neededBy, answer: list.data })
  const last = kept?.answer.languageCode === language.code ? kept.answer : null
  const sameView = kept?.type === type && kept.neededBy === neededBy

  // The list may have become shorter: go to the page that is now the last.
  const total = sameView ? (last?.total ?? 0) : 0
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const tooFar = list.status === 'ready' && list.data.total === total && page > lastPage
  useEffect(() => {
    if (tooFar) show({ type, neededBy, page: lastPage })
  }, [tooFar, show, type, neededBy, lastPage])

  // Not part of the pages: before the items, on the first one.
  const toCreate = list.status === 'ready' && page === 1 ? list.data.toCreate : []
  const upTo = toCreate.reduce((sum, line) => sum + line.upTo, 0)

  const [uploading, setUploading] = useState<MissingRecording | null>(null)
  // After an upload, also a failed one, its button may go away with the row: focus moves to the list's heading.
  const heading = useRef<HTMLHeadingElement>(null)
  const [tried, setTried] = useState(0)
  useEffect(() => {
    if (tried > 0) heading.current?.focus()
  }, [tried])
  // What was just saved onto the answer on screen: no second upload of it until the list is read again.
  const [done, setDone] = useState<{ readonly answer: RecordingWorklist; readonly recordings: readonly MissingRecording[] } | null>(null)
  const saved = list.status === 'ready' && done?.answer === list.data ? done.recordings : []
  const uploaded = (recording: MissingRecording) => {
    if (list.status === 'ready') setDone({ answer: list.data, recordings: [...saved, recording] })
    leaveDialog()
    // From the first page: a page is of the list as it is when read, so on a later one the rows have moved up.
    if (page > 1) show({ type, neededBy, page: 1 })
    else void list.reload()
  }
  const leaveDialog = () => {
    setUploading(null)
    setTried((n) => n + 1)
  }
  const closed = (attempted: boolean) => {
    if (!attempted) return setUploading(null)
    leaveDialog()
    void list.reload()
  }

  const [adding, setAdding] = useState<WorklistToCreate | null>(null)
  /** An item was created in the open dialog, which stays open when its audio was not saved. */
  const added = useRef(false)
  const closeAdd = () => {
    setAdding(null)
    if (added.current) setTried((n) => n + 1)
    added.current = false
  }

  const filtered = type !== null || neededBy !== null
  const refused = list.status === 'error' && neededBy !== null && list.error instanceof ApiError && list.error.status === 400
  const clear = (
    <Button variant="outline" size="sm" onClick={() => show(DEFAULT_VIEW)}>
      Clear filters
    </Button>
  )

  return (
    <>
      {editable ? null : (
        <Box sx={{ mb: 1.5 }}>
          <Muted>Contributors have read-only access to the library.</Muted>
        </Box>
      )}
      {last ? <WorklistGames games={last.games} language={language} /> : null}
      <FilterBar
        summary={
          // In the page from the start and emptied while a view loads, so a screen reader hears each new count.
          <span role="status">
            {list.status === 'ready' && !tooFar ? `Showing ${String(list.data.items.length)} of ${String(list.data.total)}${lastPage > 1 ? ` · Page ${String(page)} of ${String(lastPage)}` : ''}${upTo > 0 ? ` · Up to ${String(upTo)} to be created` : ''}` : null}
          </span>
        }
      >
        <NativeSelect
          compact
          aria-label="Kind of item"
          value={type ?? ''}
          onChange={(e) => show({ type: RECORDED_TYPES.find((t) => t === e.target.value) ?? null, neededBy, page: 1 })}
        >
          <option value="">Any kind</option>
          {RECORDED_TYPES.map((t) => (
            <option key={t} value={t}>
              {KINDS[t].many}
              {last ? ` (${String(last.counts[t])})` : ''}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect compact aria-label="Needed by" value={neededBy ?? ''} onChange={(e) => show({ type, neededBy: e.target.value || null, page: 1 })}>
          <option value="">Needed or not</option>
          <option value="any">Needed by a game</option>
          {last?.games.map((game) => (
            <option key={game.appId} value={game.appId}>
              {game.title}
            </option>
          ))}
          {neededBy !== null && neededBy !== 'any' && !last?.games.some((game) => game.appId === neededBy) ? <option value={neededBy}>{neededBy}</option> : null}
        </NativeSelect>
      </FilterBar>
      <SectionCard title="To record" padding="compact" titleRef={heading} titleTabIndex={-1}>
        {list.status === 'loading' ? (
          <LoadState />
        ) : refused ? (
          <Row>
            <ErrorText>{errorMessage(list.error)}</ErrorText>
            {clear}
          </Row>
        ) : list.status === 'error' ? (
          <LoadFailure message={`Couldn't load the worklist: ${errorMessage(list.error)}`} onRetry={list.reload} />
        ) : list.data.total > 0 || toCreate.length > 0 ? (
          <WorklistTable toCreate={toCreate} items={list.data.items} saved={saved} language={language} onAdd={editable ? setAdding : undefined} onUpload={editable ? setUploading : undefined} />
        ) : filtered ? (
          <Row>
            <Muted>No item matches these filters.</Muted>
            {clear}
          </Row>
        ) : (
          <Muted>Nothing in {language.displayName} is waiting for a recording.</Muted>
        )}
        {list.status !== 'error' && total > PAGE_SIZE ? <Pages page={Math.min(page, lastPage)} lastPage={lastPage} total={total} onPage={(next) => show({ type, neededBy, page: next })} /> : null}
      </SectionCard>
      {adding ? (
        <Suspense fallback={<LoadState />}>
          <AddAssetDialog
            type={adding.type}
            language={language}
            startTags={adding.tag === null ? [] : [adding.tag]}
            note={`${upToLabel(adding)}, for ${adding.neededBy.map((game) => game.title).join(', ')}.`}
            audioLater="It is in the list now: upload its recording there."
            onClose={closeAdd}
            onAdded={() => {
              added.current = true
              void list.reload()
            }}
          />
        </Suspense>
      ) : null}
      {uploading ? <UploadRecordingDialog recording={uploading} language={language} onClose={closed} onSaved={() => uploaded(uploading)} /> : null}
    </>
  )
}

function Pages({ page, lastPage, total, onPage }: { readonly page: number; readonly lastPage: number; readonly total: number; readonly onPage: (page: number) => void }) {
  const first = (page - 1) * PAGE_SIZE + 1
  return (
    <Box component="nav" aria-label="Pages" sx={{ py: 1 }}>
      <Row>
        <Button variant="outline" size="sm" aria-disabled={page === 1 || undefined} onClick={() => (page === 1 ? undefined : onPage(page - 1))}>
          Previous
        </Button>
        <Button variant="outline" size="sm" aria-disabled={page === lastPage || undefined} onClick={() => (page === lastPage ? undefined : onPage(page + 1))}>
          Next
        </Button>
        {/* Not announced: the filter bar's count says the page. */}
        <Muted>{`${String(first)} to ${String(Math.min(first + PAGE_SIZE - 1, total))} of ${String(total)}`}</Muted>
      </Row>
    </Box>
  )
}
