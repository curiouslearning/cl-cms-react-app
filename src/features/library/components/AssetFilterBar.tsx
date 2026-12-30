import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useEffect, useRef, useState } from 'react'

import { REVIEW_STATES, type AppSummary } from '@/shared/api'
import { REVIEW_LABELS } from '@/shared/lib/reviewLabels'
import { Button } from '@/shared/ui/button'
import { FilterBar } from '@/shared/ui/filter-bar'
import { Input } from '@/shared/ui/input'
import { ErrorText } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'

import { MAX_QUERY_LENGTH, pageCount, reviewOf, type LibraryView } from '../model/libraryParams'

export const SEARCH_DEBOUNCE_MS = 300

export interface FilterChange {
  readonly audio?: LibraryView['audio']
  readonly mediaDrafts?: LibraryView['mediaDrafts']
  readonly review?: LibraryView['review']
  readonly usedBy?: LibraryView['usedBy']
  readonly q?: string
}

export interface AssetFilterBarProps {
  readonly view: LibraryView
  /** The language's code: the search text is in its script and direction. */
  readonly languageCode: string
  /** The apps the "Used by" select offers. */
  readonly apps: readonly AppSummary[]
  readonly onChange: (change: FilterChange) => void
  readonly onClear: () => void
  /** The latest result set: rows on the page and every match; `null` before the first one. */
  readonly result: { readonly shown: number; readonly total: number } | null
  /** The latest snapshot's id, `null` before the first snapshot, `undefined` while the summary has not loaded. */
  readonly snapshotId: string | null | undefined
  /** A filter the server refused (an app that no longer exists), with a way out. */
  readonly problem?: string | null
}

/**
 * The filters above the table (spec 016, FR-007 to FR-009): audio state, a draft waiting for review (Git Issue 83), the review state (Git Issue 40), the app using the item, a text search
 * (debounced), and the "Showing X of N · snapshot <id>" summary. Its polite status text changes only when a result set
 * arrives, so a screen reader hears it once per result, not per keystroke.
 */
export function AssetFilterBar({ view, languageCode, apps, onChange, onClear, result, snapshotId, problem = null }: AssetFilterBarProps) {
  const [text, setText] = useState(view.q)
  const sent = useRef(view.q)
  // The URL changed elsewhere (another tab, Clear filters): show it. Adjusted while rendering, not in an effect.
  const [shownQ, setShownQ] = useState(view.q)
  if (view.q !== shownQ) {
    setShownQ(view.q)
    setText(view.q)
  }
  useEffect(() => {
    sent.current = view.q
  }, [view.q])

  // The search is sent once typing pauses.
  useEffect(() => {
    if (text === sent.current) return
    const timer = setTimeout(() => {
      sent.current = text
      onChange({ q: text })
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [text, onChange])

  const known = apps.some((a) => a.id === view.usedBy)
  return (
    <>
      <FilterBar
        summary={
          result ? (
            <span role="status">
              {`Showing ${String(result.shown)} of ${String(result.total)}`}
              {snapshotId === undefined ? null : snapshotId === null ? (
                ' · no snapshot yet'
              ) : (
                <>
                  {' · snapshot '}
                  <Box component="span" sx={{ typography: 'mono' }}>
                    {snapshotId}
                  </Box>
                </>
              )}
              {` · Page ${String(view.page)} of ${String(pageCount(result.total))}`}
            </span>
          ) : null
        }
      >
        <NativeSelect compact aria-label="Audio" value={view.audio} onChange={(e) => onChange({ audio: audioOf(e.target.value) })}>
          <option value="any">Any audio</option>
          <option value="missing">Audio missing</option>
          <option value="linked">Audio linked</option>
        </NativeSelect>
        <NativeSelect compact aria-label="Drafts" value={view.mediaDrafts} onChange={(e) => onChange({ mediaDrafts: draftsOf(e.target.value) })}>
          <option value="any">Any drafts</option>
          <option value="pending">Draft waiting</option>
          <option value="none">No draft waiting</option>
        </NativeSelect>
        <NativeSelect compact aria-label="Review" value={view.review} onChange={(e) => onChange({ review: reviewOf(e.target.value) })}>
          <option value="any">Any review</option>
          {REVIEW_STATES.map((state) => (
            <option key={state} value={state}>
              {REVIEW_LABELS[state]}
            </option>
          ))}
          <option value="changed">Changed since its review</option>
        </NativeSelect>
        <NativeSelect compact aria-label="Used by" value={view.usedBy} onChange={(e) => onChange({ usedBy: e.target.value })}>
          <option value="any">Used by any app</option>
          {apps.map((app) => (
            <option key={app.id} value={app.id}>
              {app.name}
            </option>
          ))}
          {view.usedBy !== 'any' && view.usedBy !== 'none' && !known ? <option value={view.usedBy}>{view.usedBy}</option> : null}
          <option value="none">Not used yet</option>
        </NativeSelect>
        <Box sx={{ width: { xs: '100%', sm: 220 } }}>
          <Input
            type="search"
            dir="auto"
            lang={languageCode}
            aria-label="Search by text"
            placeholder="Search"
            maxLength={MAX_QUERY_LENGTH}
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Box>
      </FilterBar>
      {problem ? (
        <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1.5 }}>
          <ErrorText>{problem}</ErrorText>
          <Button variant="outline" size="sm" onClick={onClear}>
            Clear filters
          </Button>
        </Stack>
      ) : null}
    </>
  )
}

function audioOf(value: string): LibraryView['audio'] {
  return value === 'missing' || value === 'linked' ? value : 'any'
}

function draftsOf(value: string): LibraryView['mediaDrafts'] {
  return value === 'pending' || value === 'none' ? value : 'any'
}
