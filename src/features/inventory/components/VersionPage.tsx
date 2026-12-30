import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Fragment, useState, type ReactNode } from 'react'
import { useParams } from 'react-router'

import { ApiError, errorMessage, isNotFound, REVIEW_STATES, useApi, type AssetProvenance, type InventoryItem, type PublishedProvenance, type RecordedReview, type VersionProvenance } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { REVIEW_LABELS, REVIEW_TONES } from '@/shared/lib/reviewLabels'
import { Button } from '@/shared/ui/button'
import { Code, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { PagerButton } from '@/shared/ui/pager-button'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { TitledPanel } from '@/shared/ui/titled-panel'

import { describeItem } from '../model/buildTree'

const NOT_RECORDED = 'Not recorded'
/** Library items on one page. */
const PAGE_SIZE = 50

/** `/inventory/versions/:id` (Git Issue 58, R-66): where one version came from and what its newest Publish was made from; read only. */
export function VersionPage() {
  const { id = '' } = useParams()
  const api = useApi()
  const result = useAsync(async () => {
    const [item, provenance] = await Promise.all([api.content.item(id), api.content.provenance(id)])
    return { item, provenance }
  }, [api, id])
  return (
    <>
      <PageHeader title="Content version" actions={<RouterLink to="/inventory">All content versions</RouterLink>} />
      {result.status === 'ready' ? (
        <Stack sx={{ gap: 2 }}>
          <Origin item={result.data.item} origin={result.data.provenance.origin} />
          <Published key={id} itemId={id} published={result.data.provenance.published} />
        </Stack>
      ) : (
        <TitledPanel title="Version">
          {result.status === 'loading' ? (
            <LoadState />
          ) : isNotFound(result.error) || (result.error instanceof ApiError && result.error.status === 400) ? (
            // Trying again can't help: the address holds no id (400) or no version has it.
            <Muted>This version doesn&apos;t exist. It may have been deleted: choose one from the list.</Muted>
          ) : (
            <LoadFailure message={`Couldn't load the version: ${errorMessage(result.error)}`} onRetry={result.reload} retryLabel="Try again: load the version" />
          )}
        </TitledPanel>
      )}
    </>
  )
}

/** Facts as a description list, one per line. */
function Facts({ facts }: { readonly facts: readonly (readonly [name: string, value: ReactNode])[] }) {
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'max-content minmax(0, 1fr)', columnGap: 2, rowGap: 0.75, typography: 'body2' }}>
      {facts.map(([name, value]) => (
        <Fragment key={name}>
          <Box component="dt" sx={{ color: 'text.secondary' }}>
            {name}
          </Box>
          <Box component="dd" sx={{ m: 0, minWidth: 0 }}>
            {value}
          </Box>
        </Fragment>
      ))}
    </Box>
  )
}

function Origin({ item, origin }: { readonly item: InventoryItem; readonly origin: VersionProvenance['origin'] }) {
  const { uploadedAt, uploadedBy, sha256 } = origin
  return (
    <TitledPanel title={describeItem(item)}>
      <Facts
        facts={[
          ['Came from', 'A ZIP that was uploaded, not built from a snapshot'],
          ['Uploaded', <LocalTime key="at" value={uploadedAt} />],
          ['Uploaded by (user id)', uploadedBy?.userId ? <Code key="by">{uploadedBy.userId}</Code> : NOT_RECORDED],
          ['Role then', uploadedBy?.role ?? NOT_RECORDED],
          ['ZIP checksum (SHA-256)', sha256 === null ? NOT_RECORDED : <Code key="sha256">{sha256}</Code>],
        ]}
      />
    </TitledPanel>
  )
}

function Published({ itemId, published }: { readonly itemId: string; readonly published: VersionProvenance['published'] }) {
  if (published === null) {
    return (
      <TitledPanel title="Not published">
        <Muted>No Publish has sent this version yet.</Muted>
      </TitledPanel>
    )
  }
  const { revision, publishedAt, rollbackOf, live, languages } = published
  return (
    <TitledPanel
      title={`Published in revision ${String(revision)}`}
      chip={live ? <StatusChip tone="green">Live</StatusChip> : undefined}
      details={
        <>
          The newest Publish that sent this version, <LocalTime value={publishedAt} />
          {rollbackOf === null ? null : `. A rollback: it put revision ${String(rollbackOf)} back, and this is that revision's record`}
        </>
      }
    >
      {languages.map((language) => (
        <Language key={language.langCode} itemId={itemId} revision={revision} language={language} />
      ))}
    </TitledPanel>
  )
}

function Language({ itemId, revision, language }: { readonly itemId: string; readonly revision: number; readonly language: PublishedProvenance }) {
  const names = useLanguageNames()
  const { langCode, apps, record } = language
  const name = languageNameOf(names.status === 'ready' ? names.data : null, langCode)
  return (
    <Stack component="section" aria-label={name} sx={{ gap: 1, borderTop: 1, borderColor: 'divider', pt: 2 }}>
      <Typography component="h3" variant="h3">
        {name}
      </Typography>
      <Facts
        facts={[
          ['Games', apps.join(', ')],
          [
            'Library snapshot',
            record === null ? (
              NOT_RECORDED
            ) : record.snapshotId === null ? (
              'None: these games used no library item'
            ) : (
              <RouterLink key="snapshot" to={`/library/snapshots/${encodeURIComponent(record.snapshotId)}`}>
                {record.snapshotId}
              </RouterLink>
            ),
          ],
          [
            'Review states then',
            record === null ? (
              NOT_RECORDED
            ) : record.assetsTotal === 0 ? (
              'No items'
            ) : (
              <Row key="states">
                {REVIEW_STATES.filter((state) => record.reviewStates[state] > 0).map((state) => (
                  <StatusChip key={state} tone={REVIEW_TONES[state]}>
                    {`${REVIEW_LABELS[state]}: ${String(record.reviewStates[state])}`}
                  </StatusChip>
                ))}
              </Row>
            ),
          ],
        ]}
      />
      {record !== null && record.assetsTotal > 0 ? (
        <Items itemId={itemId} revision={revision} langCode={langCode} name={name} total={record.assetsTotal} given={record.assets} />
      ) : null}
    </Stack>
  )
}

interface ItemsProps {
  readonly itemId: string
  readonly revision: number
  readonly langCode: string
  readonly name: string
  readonly total: number
  /** The items, when the version shipped in this language only. */
  readonly given: readonly AssetProvenance[] | null
}

/** The library items behind a button; read when it is pressed, unless they came with the page. */
function Items({ name, total, ...source }: ItemsProps) {
  const [open, setOpen] = useState(false)
  const label = `${open ? 'Hide' : 'Show'} the ${total === 1 ? '1 library item' : `${String(total)} library items`}`
  return (
    <>
      <Box>
        <Button variant="outline" size="sm" aria-expanded={open} aria-label={`${label}, ${name}`} onClick={() => setOpen((now) => !now)}>
          {label}
        </Button>
      </Box>
      {open ? <LoadedItems name={name} {...source} /> : null}
    </>
  )
}

function LoadedItems({ itemId, revision, langCode, name, given }: Omit<ItemsProps, 'total'>) {
  const api = useApi()
  const result = useAsync(async () => {
    if (given !== null) return given
    const { published } = await api.content.provenance(itemId, { revision, langCode })
    return published?.languages.find((l) => l.langCode === langCode)?.record?.assets ?? []
  }, [api, itemId, revision, langCode, given])
  if (result.status === 'loading') return <LoadState />
  if (result.status === 'error') {
    return <LoadFailure message={`Couldn't load the library items: ${errorMessage(result.error)}`} onRetry={result.reload} retryLabel={`Try again: load the library items, ${name}`} />
  }
  return <ItemsTable name={name} assets={result.data} />
}

function ItemsTable({ name, assets }: { readonly name: string; readonly assets: readonly AssetProvenance[] }) {
  const [offset, setOffset] = useState(0)
  const total = assets.length
  const end = Math.min(offset + PAGE_SIZE, total)
  return (
    <>
      <Table label={`Library items, ${name}`}>
        <TableHeader>
          <TableRow>
            <TableHead>Item</TableHead>
            <TableHead>Review then</TableHead>
            <TableHead>Recordings</TableHead>
            <TableHead>Audio fingerprint</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {assets.slice(offset, end).map((asset) => (
            <TableRow key={asset.key}>
              <TableCell rowHeader>
                <Code>{asset.key}</Code>
              </TableCell>
              <TableCell>{reviewText(asset.review)}</TableCell>
              <TableCell>
                {asset.recordings.length === 0
                  ? 'None'
                  : asset.recordings.map((r, index) => (
                      <Box key={r.soundId ?? String(index)}>
                        {r.version === null ? 'Version not kept' : `Version ${String(r.version)}`}: {reviewText(r)}
                      </Box>
                    ))}
              </TableCell>
              <TableCell>{asset.audioFingerprint === null ? 'No audio' : <Code>{asset.audioFingerprint}</Code>}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {total > PAGE_SIZE ? (
        <Box component="nav" aria-label={`Pages of library items, ${name}`}>
          <Row>
            <PagerButton label="Previous" disabled={offset === 0} onClick={() => setOffset(offset - PAGE_SIZE)} />
            <PagerButton label="Next" disabled={end === total} onClick={() => setOffset(offset + PAGE_SIZE)} />
            {/* In the page from the start, so a screen reader hears the new range when the page changes. */}
            <Box aria-live="polite">
              <Muted>
                {offset + 1} to {end} of {total}
              </Muted>
            </Box>
          </Row>
        </Box>
      ) : null}
    </>
  )
}

const reviewText = ({ state, changedSince }: RecordedReview) => `${REVIEW_LABELS[state]}${changedSince ? ', changed since' : ''}`
