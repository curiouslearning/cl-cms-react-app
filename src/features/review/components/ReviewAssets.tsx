import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useState } from 'react'

import { errorMessage, REVIEW_ASSET_TYPES, useApi, type ReviewAsset, type ReviewAssetType, type ReviewLanguage } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { ContentText } from '@/shared/ui/content-text'
import { FilterBar } from '@/shared/ui/filter-bar'
import { Muted, Row } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadState } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

const PAGE_SIZE = 50

const TYPES: Record<ReviewAssetType, { readonly title: string; readonly none: string }> = {
  grapheme: { title: 'Letters', none: 'letters' },
  word: { title: 'Words', none: 'words' },
  syllable: { title: 'Syllables', none: 'syllables' },
  sentence: { title: 'Sentences', none: 'sentences' },
}

/** The assets of a language, one type at a time (Git Issue 61). The chosen type stays when the language changes. */
export function ReviewAssets({ language }: { readonly language: ReviewLanguage }) {
  const [type, setType] = useState<ReviewAssetType>('grapheme')
  return (
    <>
      <FilterBar label="Show">
        <NativeSelect
          compact
          aria-label="Kind of asset"
          value={type}
          onChange={(e) => setType(REVIEW_ASSET_TYPES.find((t) => t === e.target.value) ?? 'grapheme')}
        >
          {REVIEW_ASSET_TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPES[t].title}
            </option>
          ))}
        </NativeSelect>
      </FilterBar>
      {/* Keyed, so another language or kind starts at its first page. */}
      <AssetList key={`${language.code} ${type}`} language={language} type={type} />
    </>
  )
}

function AssetList({ language, type }: { readonly language: ReviewLanguage; readonly type: ReviewAssetType }) {
  const api = useApi()
  const [offset, setOffset] = useState(0)
  const page = useAsync(() => api.review.assets({ language: language.code, type, limit: PAGE_SIZE, offset }), [api, language.code, type, offset])
  // Kept while the next page loads, so the page buttons stay in place and keep keyboard focus.
  const [total, setTotal] = useState(0)
  if (page.status === 'ready' && page.data.total !== total) setTotal(page.data.total)
  // The list may have become shorter since the last page: go to the page that is now the last.
  const lastOffset = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1) * PAGE_SIZE
  if (page.status === 'ready' && page.data.total === total && offset > lastOffset) setOffset(lastOffset)
  const { title, none } = TYPES[type]
  const first = offset === 0
  const last = offset + PAGE_SIZE >= total

  return (
    <SectionCard title={title} padding="compact">
      {page.status === 'loading' ? (
        <LoadState />
      ) : page.status === 'error' ? (
        <LoadFailure message={`Couldn't load the ${none}: ${errorMessage(page.error)}`} onRetry={page.reload} retryLabel={`Try again: load the ${none}`} />
      ) : page.data.total === 0 ? (
        <Muted>
          {language.displayName} has no {none} yet.
        </Muted>
      ) : (
        <Table label={`${title} in ${language.displayName}`}>
          <TableHeader>
            <TableRow>
              <TableHead>Text</TableHead>
              {type === 'grapheme' ? <TableHead>Picture</TableHead> : null}
              <TableHead>Recordings</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.data.items.map((asset) => (
              <AssetRow key={asset.id} asset={asset} lang={language.code} />
            ))}
          </TableBody>
        </Table>
      )}
      {total > PAGE_SIZE ? (
        <Box component="nav" aria-label="Pages" sx={{ py: 1 }}>
          <Row>
            <Button variant="outline" size="sm" aria-disabled={first || undefined} onClick={() => (first ? undefined : setOffset(offset - PAGE_SIZE))}>
              Previous
            </Button>
            <Button variant="outline" size="sm" aria-disabled={last || undefined} onClick={() => (last ? undefined : setOffset(offset + PAGE_SIZE))}>
              Next
            </Button>
            {/* In the page from the start, so a screen reader hears the new range when the page changes. */}
            <Box component="span" aria-live="polite">
              <Muted>
                {offset + 1} to {Math.min(offset + PAGE_SIZE, total)} of {total}
              </Muted>
            </Box>
          </Row>
        </Box>
      ) : null}
    </SectionCard>
  )
}

/** The player's name; a letter may carry one label twice, and then each is numbered. */
function playerName({ text, recordings }: ReviewAsset, index: number): string {
  const label = recordings[index]?.label ?? null
  if (label === null) return `Recording of ${text}`
  const same = recordings.filter((r) => r.label === label).length > 1
  const nth = recordings.slice(0, index + 1).filter((r) => r.label === label).length
  return `Recording of ${text}, ${label}${same ? ` (${String(nth)})` : ''}`
}

function AssetRow({ asset, lang }: { readonly asset: ReviewAsset; readonly lang: string }) {
  return (
    <TableRow>
      <TableCell rowHeader>
        <ContentText lang={lang}>{asset.text}</ContentText>
      </TableCell>
      {asset.type === 'grapheme' ? (
        <TableCell>
          {asset.imageUrl ? (
            <Box component="img" src={asset.imageUrl} alt={`Picture for ${asset.text}`} loading="lazy" sx={{ width: 64, height: 64, objectFit: 'contain' }} />
          ) : (
            <Muted>No picture</Muted>
          )}
        </TableCell>
      ) : null}
      <TableCell>
        {asset.recordings.length === 0 ? <Muted>No recording</Muted> : null}
        <Stack sx={{ gap: 1 }}>
          {asset.recordings.map((recording, index) => (
            // A letter may carry one label twice; the list is only ever replaced whole.
            <Row key={index}>
              {recording.label === null ? null : <Muted>{recording.label}</Muted>}
              {recording.audioUrl ? (
                <Box
                  component="audio"
                  controls
                  preload="none"
                  src={recording.audioUrl}
                  aria-label={playerName(asset, index)}
                  sx={{ width: '100%', maxWidth: 280, height: 40 }}
                />
              ) : (
                <Muted>No recording</Muted>
              )}
            </Row>
          ))}
        </Stack>
      </TableCell>
    </TableRow>
  )
}
