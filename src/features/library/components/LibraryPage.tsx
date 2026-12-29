import Box from '@mui/material/Box'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { RequireLanguage, useCurrentLanguage } from '@/features/current-language'
import { ApiError, errorMessage, useApi, type AssetType, type Language, type LibraryAssetSummary, type Page } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { ListDetailLayout } from '@/shared/ui/list-detail'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'

import { ASSET_TABS, tabOf, type AssetTabId } from '../model/assetTypes'
import { offsetOf, PAGE_SIZE, pageCount, parseView, withTab, writeView, type LibraryView } from '../model/libraryParams'
import { useAudioPlayback } from './useAudioPlayback'
import { AddAssetDialog } from './AddAssetDialog'
import { AssetActions } from './AssetActions'
import { AssetDetail } from './AssetDetail'
import { AssetFilterBar, type FilterChange } from './AssetFilterBar'
import { AssetTable } from './AssetTable'
import { SnapshotAction } from './SnapshotAction'
import { LibraryHeader } from './LibraryHeader'

function isBadRequest(error: unknown): boolean {
  return error instanceof ApiError && error.status === 400
}

/** `/library` (spec 016): one page for a language's letters, phonemes, syllables, words and sentences. */
export function LibraryPage() {
  const current = useCurrentLanguage()
  if (current.status === 'ready' && current.language) return <Library language={current.language} />
  // Loading, failed or no language: the heading and picker stay, with what stands in for the page.
  return (
    <>
      <LibraryHeader />
      <RequireLanguage>{() => null}</RequireLanguage>
    </>
  )
}

function Library({ language }: { readonly language: Language }) {
  const api = useApi()
  const base = useId()
  const [params, setParams] = useSearchParams()
  const urlView = useMemo(() => parseView(params), [params])
  // Another language: its page 1, nothing selected (FR-005). Until the URL says so, the view is derived as such in the same
  // render, so no request goes out with the old page. The first render keeps what the link says.
  const [shownFor, setShownFor] = useState(language.code)
  const switched = shownFor !== language.code
  const view = useMemo(() => (switched ? { ...urlView, page: 1, asset: null } : urlView), [switched, urlView])
  // The newest view, for callbacks that must not change identity with every URL change (the debounced search).
  const latestView = useRef(view)
  useEffect(() => {
    latestView.current = view
  }, [view])

  /** Writes the view to the URL: a new history entry for the tab and the selection, a replaced one for the rest. */
  const show = useCallback(
    (next: LibraryView, replace: boolean) => {
      setParams(writeView(next), { replace })
    },
    [setParams],
  )

  const urlReset = urlView.page === 1 && urlView.asset === null
  // The URL has caught up: the derived view is no longer needed. Adjusted while rendering, not in an effect.
  if (switched && urlReset) setShownFor(language.code)
  useEffect(() => {
    if (switched && !urlReset) show({ ...urlView, page: 1, asset: null }, true)
  }, [switched, urlReset, urlView, show])

  const summary = useAsync(() => api.library.summary(language.code), [api, language.code])
  const apps = useAsync(() => api.apps.list(), [api])

  const type = tabOf(view.tab).type
  const list = useAsync(
    () =>
      api.library.assets({
        language: language.code,
        type,
        ...(view.q === '' ? {} : { q: view.q }),
        ...(view.audio === 'any' ? {} : { audio: view.audio }),
        ...(view.mediaDrafts === 'any' ? {} : { mediaDrafts: view.mediaDrafts }),
        ...(view.review === 'any' ? {} : { review: view.review }),
        ...(view.usedBy === 'any' ? {} : { usedBy: view.usedBy }),
        limit: PAGE_SIZE,
        offset: offsetOf(view.page),
      }),
    [api, language.code, type, view.q, view.audio, view.mediaDrafts, view.review, view.usedBy, view.page],
  )

  // The last result set of this language and type stays on screen while the next one loads.
  const listKey = `${language.code}|${type}`
  const [kept, setKept] = useState<{ readonly key: string; readonly page: Page<LibraryAssetSummary> } | null>(null)
  const loaded = list.status === 'ready' ? list.data : null
  if (loaded && kept?.page !== loaded) setKept({ key: listKey, page: loaded })
  // A failed request hides the rows of the earlier filters: the error stands alone, with its retry.
  const current = list.status !== 'error' && kept?.key === listKey ? kept.page : null
  // A page left empty (by a deletion) falls back to the last page that has items.
  const emptyPage = loaded !== null && loaded.items.length === 0 && loaded.total > 0 && view.page > 1 ? pageCount(loaded.total) : null
  useEffect(() => {
    if (emptyPage !== null) show({ ...latestView.current, page: emptyPage }, true)
  }, [emptyPage, show])

  const filter = useCallback(
    (change: FilterChange) => show({ ...latestView.current, ...change, page: 1 }, true),
    [show],
  )
  const clearFilters = useCallback(() => show({ ...latestView.current, audio: 'any', mediaDrafts: 'any', review: 'any', usedBy: 'any', q: '', page: 1 }, true), [show])
  const user = useCurrentUser()
  const editable = canEdit(user.role)
  // The type of the item being added, while its dialog is open.
  const [adding, setAdding] = useState<AssetType | null>(null)
  const playback = useAudioPlayback()
  // Nothing keeps playing under a view that no longer shows it: another tab, filter, page, language, or no selection.
  const stopPlayback = playback.stop
  useEffect(() => {
    stopPlayback()
  }, [stopPlayback, language.code, view.tab, view.q, view.audio, view.mediaDrafts, view.review, view.usedBy, view.page])
  const selected = view.asset
  useEffect(() => {
    if (selected === null) stopPlayback()
  }, [selected, stopPlayback])

  // Set when an item is selected by keyboard: the panel then takes focus.
  const [focusDetail, setFocusDetail] = useState<{ readonly id: string; readonly n: number } | null>(null)
  // Bumped when the selected item changes elsewhere (an edit): the panel loads it again.
  const [refresh, setRefresh] = useState(0)
  const reloadList = list.reload
  // Delete: the selection clears, the counts and the list reload, focus goes to the list, and a page left empty by
  // the deletion falls back to the last page that has items.
  const tableHeading = useRef<HTMLHeadingElement>(null)
  const usedByHeading = useRef<HTMLHeadingElement>(null)
  const [focusTable, setFocusTable] = useState(0)
  useEffect(() => {
    if (focusTable > 0) tableHeading.current?.focus()
  }, [focusTable])
  const reloadSummary = summary.reload
  const deleted = useCallback(() => {
    show({ ...latestView.current, asset: null }, false)
    reloadSummary()
    reloadList()
    setFocusTable((n) => n + 1)
  }, [show, reloadSummary, reloadList])
  const changed = useCallback(() => {
    setRefresh((n) => n + 1)
    reloadList()
  }, [reloadList])
  const filtered = view.q !== '' || view.audio !== 'any' || view.mediaDrafts !== 'any' || view.review !== 'any' || view.usedBy !== 'any'
  const refused = list.status === 'error' && view.usedBy !== 'any' && isBadRequest(list.error)

  return (
    <>
      <LibraryHeader
        {...(editable
          ? {
              actions: (
                <>
                  <SnapshotAction key={language.code} languageCode={language.code} onTaken={() => summary.reload()} />
                  <Button onClick={() => setAdding(type)}>Add or upload</Button>
                </>
              ),
            }
          : {})}
      />
      {editable ? null : (
        <Box sx={{ mb: 1.5 }}>
          <Muted>Contributors have read-only access to the library.</Muted>
        </Box>
      )}
      {adding ? (
        <AddAssetDialog
          type={adding}
          language={language}
          onClose={() => setAdding(null)}
          onAdded={(asset, stillChosen) => {
            summary.reload()
            list.reload()
            if (stillChosen) show({ ...latestView.current, asset }, false)
          }}
        />
      ) : null}
      <Tabs
        value={view.tab}
        onChange={(_event, tab: AssetTabId) => show(withTab(view, tab), false)}
        aria-label="Asset types"
        variant="scrollable"
        scrollButtons={false}
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        {ASSET_TABS.map((tab) => (
          <Tab
            key={tab.id}
            value={tab.id}
            id={`${base}-tab-${tab.id}`}
            aria-controls={`${base}-panel`}
            label={
              <>
                {tab.label}
                {summary.status === 'ready' ? (
                  <>
                    {' '}
                    <Box component="span" sx={{ typography: 'mono', color: 'text.secondary' }}>
                      {String(summary.data.counts[tab.type].total)}
                    </Box>
                  </>
                ) : null}
              </>
            }
            sx={{ textTransform: 'none' }}
          />
        ))}
      </Tabs>
      {summary.status === 'error' ? (
        <Box sx={{ mb: 1.5 }}>
          <LoadFailure message={`Couldn't load the counts: ${errorMessage(summary.error)}`} onRetry={summary.reload} />
        </Box>
      ) : null}
      <Box role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${view.tab}`}>
        <AssetFilterBar
          // A search still waiting for its pause must not leak into the next tab or language.
          key={`${language.code}|${view.tab}`}
          view={view}
          languageCode={language.code}
          apps={apps.status === 'ready' ? apps.data : []}
          onChange={filter}
          onClear={clearFilters}
          result={current ? { shown: current.items.length, total: current.total } : null}
          snapshotId={summary.status === 'ready' ? summary.data.latestSnapshotId : undefined}
          problem={refused ? errorMessage(list.error) : null}
        />
        <ListDetailLayout
          detailLabel="Asset detail"
          list={
            refused ? null : (
              <AssetTable
                tab={tabOf(view.tab)}
                languageName={language.displayName}
                result={current}
                loading={list.status === 'loading'}
                error={list.status === 'error' ? errorMessage(list.error) : null}
                onRetry={list.reload}
                filtered={filtered}
                onClearFilters={clearFilters}
                editable={editable}
                page={view.page}
                onPage={(page) => show({ ...view, page }, true)}
                selectedId={view.asset}
                onSelect={(asset, byKeyboard) => {
                  setFocusDetail((last) => (byKeyboard ? { id: asset, n: (last?.n ?? 0) + 1 } : null))
                  show({ ...view, asset }, false)
                }}
                playback={playback}
                headingRef={tableHeading}
              />
            )
          }
          detail={
            <AssetDetail assetId={view.asset} focusRequest={focusDetail} usedByHeadingRef={usedByHeading} refresh={refresh} editable={editable} onChanged={changed} playback={playback} onClear={() => show({ ...view, asset: null }, false)}>
              {editable
                ? (asset) => <AssetActions asset={asset} onChanged={changed} onDeleted={deleted} onShowUsages={() => usedByHeading.current?.focus()} />
                : undefined}
            </AssetDetail>
          }
        />
      </Box>
    </>
  )
}
