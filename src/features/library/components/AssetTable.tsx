import Box from '@mui/material/Box'
import MuiButton from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, type Ref } from 'react'

import type { LibraryAssetSummary, Page } from '@/shared/api'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { ContentText } from '@/shared/ui/content-text'
import { Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import type { AssetTab } from '../model/assetTypes'
import { pageCount } from '../model/libraryParams'
import { hasSecondLine } from '../model/rowText'
import type { AudioPlayback } from './useAudioPlayback'
import { ReviewChip } from './AssetReviews'
import { PlayButton } from './PlayButton'
import { SecondLine } from './SecondLine'

export interface AssetTableProps {
  readonly tab: AssetTab
  readonly languageName: string
  /** The latest result set of this language and type (kept while the next one loads); `null` before the first. */
  readonly result: Page<LibraryAssetSummary> | null
  /** The next result set is on its way: the rows stay and the table is marked busy. */
  readonly loading: boolean
  /** Why the list could not load; `null` when it did. */
  readonly error: string | null
  readonly onRetry: () => void
  /** Any filter is set: an empty result then says nothing matches, rather than that there are none. */
  readonly filtered: boolean
  readonly onClearFilters: () => void
  readonly editable: boolean
  readonly page: number
  readonly onPage: (page: number) => void
  readonly selectedId: string | null
  /** `byKeyboard` is true for Enter and Space on the row's button (a click with no pointer), false for the mouse. */
  readonly onSelect: (id: string, byKeyboard: boolean) => void
  readonly playback: AudioPlayback
  /** The card's title, which takes focus when the selected item is deleted. */
  readonly headingRef?: Ref<HTMLHeadingElement>
}

const appsText = (n: number) => (n === 0 ? 'Not used yet' : `${String(n)} ${n === 1 ? 'app' : 'apps'}`)

/**
 * The library's list (spec 016, FR-010 to FR-013): a compact card with a table of the page's items, a button in each
 * first cell that selects it, a play button and audio chip, the review state (Git Issue 40), "N apps", and Previous/Next. A row is not focusable, so the
 * keyboard acts through its first-cell button; clicking the row is a shortcut to the same action.
 */
export function AssetTable(props: AssetTableProps) {
  const { tab, result, loading, error, headingRef } = props
  const title = tab.label
  return (
    <SectionCard title={title} padding="compact" titleTabIndex={-1} {...(headingRef ? { titleRef: headingRef } : {})}>
      <Box aria-busy={loading || undefined}>
        {result ? <Rows {...props} result={result} /> : error ? <Problem {...props} error={error} /> : <LoadState />}
      </Box>
      {result && error ? <Problem {...props} error={error} /> : null}
    </SectionCard>
  )
}

function Problem({ tab, error, onRetry }: Pick<AssetTableProps, 'tab' | 'onRetry'> & { readonly error: string }) {
  return (
    <Box sx={{ py: 1.5 }}>
      <LoadFailure message={`Couldn't load the ${tab.plural}: ${error}`} onRetry={onRetry} />
    </Box>
  )
}

function Rows(props: AssetTableProps & { readonly result: Page<LibraryAssetSummary> }) {
  const { tab, languageName, result, filtered, onClearFilters, editable, page, onPage, selectedId, onSelect, playback } = props
  const base = useId()
  const pages = pageCount(result.total)
  const failed = playback.state === 'error' ? result.items.find((a) => a.id === playback.activeId) : undefined

  if (result.items.length === 0 && result.total === 0) {
    return (
      <Stack sx={{ py: 3, gap: 1, alignItems: 'flex-start' }}>
        {filtered ? (
          <>
            <Typography>No items match these filters</Typography>
            <Button variant="outline" size="sm" onClick={onClearFilters}>
              Clear filters
            </Button>
          </>
        ) : (
          <>
            <Typography>{`No ${tab.plural} in ${languageName} yet`}</Typography>
            {editable ? <Muted>Add or upload to create one.</Muted> : null}
          </>
        )}
      </Stack>
    )
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tab.noun}</TableHead>
            <TableHead>Audio</TableHead>
            <TableHead>Review</TableHead>
            <TableHead>Used by</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.items.map((asset) => {
            const selected = asset.id === selectedId
            const second = hasSecondLine(asset)
            const textId = `${base}-${asset.id}-text`
            const noteId = `${base}-${asset.id}-note`
            const draftId = `${base}-${asset.id}-draft`
            const waiting = asset.pendingMediaDrafts > 0
            const describedBy = [second ? noteId : null, waiting ? draftId : null].filter((id) => id !== null).join(' ')
            return (
              <TableRow key={asset.id} selected={selected} onActivate={() => onSelect(asset.id, false)}>
                <TableCell>
                  <Box
                    component="button"
                    type="button"
                    aria-current={selected ? 'true' : undefined}
                    aria-labelledby={textId}
                    aria-describedby={describedBy === '' ? undefined : describedBy}
                    onClick={(event) => onSelect(asset.id, event.detail === 0)}
                    sx={{
                      all: 'unset',
                      boxSizing: 'border-box',
                      display: 'block',
                      cursor: 'pointer',
                      maxWidth: '100%',
                      borderRadius: 0.5,
                      '&:focus-visible': { outline: 2, outlineStyle: 'solid', outlineColor: 'primary.main', outlineOffset: 2 },
                    }}
                  >
                    <Box id={textId} component="span" sx={{ display: 'block', fontWeight: 700, overflowWrap: 'anywhere' }}>
                      <ContentText lang={asset.languageCode}>{asset.text}</ContentText>
                    </Box>
                    {second ? (
                      <Box id={noteId} component="span" sx={{ display: 'block', typography: 'body2', color: 'text.secondary', overflowWrap: 'anywhere' }}>
                        <SecondLine asset={asset} />
                      </Box>
                    ) : null}
                  </Box>
                  {/* Git Issue 83: an AI client's picture or recording waits for review; said in words, not colour alone. */}
                  {waiting ? (
                    <Box id={draftId} sx={{ mt: 0.5 }}>
                      <Badge variant="warning">
                        Draft waiting
                      </Badge>
                    </Box>
                  ) : null}
                </TableCell>
                <TableCell>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                    {asset.audioUrl ? <PlayButton id={asset.id} text={asset.text} url={asset.audioUrl} playback={playback} /> : null}
                    <StatusChip tone={asset.audioState === 'linked' ? 'green' : 'amber'}>
                      {asset.audioState === 'linked' ? 'Audio linked' : 'Audio missing'}
                    </StatusChip>
                  </Stack>
                </TableCell>
                <TableCell>
                  <ReviewChip state={asset.review.state} />
                  {asset.review.changedSince ? <Muted>Changed since its review</Muted> : null}
                </TableCell>
                <TableCell>
                  <Typography variant="body2" sx={{ whiteSpace: 'nowrap', color: asset.usedByApps.length === 0 ? 'text.secondary' : 'text.primary' }}>
                    {appsText(asset.usedByApps.length)}
                  </Typography>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      <Typography role="status" variant="body2" color="error" sx={{ minHeight: failed ? undefined : 0 }}>
        {failed ? (
          <>
            {'Couldn’t play the audio of '}
            <ContentText lang={failed.languageCode}>{failed.text}</ContentText>
          </>
        ) : null}
      </Typography>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'flex-end', gap: 1, py: 1 }}>
        <Pager label="Previous" disabled={page <= 1} onClick={() => onPage(page - 1)} />
        <Typography variant="body2" color="textSecondary" component="span">{`Page ${String(page)} of ${String(pages)}`}</Typography>
        <Pager label="Next" disabled={page >= pages} onClick={() => onPage(page + 1)} />
      </Stack>
    </>
  )
}

/** Stays focusable at the ends (`aria-disabled`), so focus is not lost when the last page is reached. */
function Pager({ label, disabled, onClick }: { readonly label: string; readonly disabled: boolean; readonly onClick: () => void }) {
  return (
    <MuiButton
      size="small"
      variant="outlined"
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onClick()
      }}
      sx={{ '&[aria-disabled="true"]': { opacity: 0.5, cursor: 'default' } }}
    >
      {label}
    </MuiButton>
  )
}
