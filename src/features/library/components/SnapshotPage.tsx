import Typography from '@mui/material/Typography'
import { useParams } from 'react-router'

import { ApiError, ASSET_TYPES, errorMessage, isNotFound, useApi, type LibrarySnapshotDetail, type SnapshotItemType } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { Code, Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { TitledPanel } from '@/shared/ui/titled-panel'

import { nounOf, tabForType } from '../model/assetTypes'

const typeName = (type: SnapshotItemType) => (type === 'ui_text' ? 'UI text' : nounOf(type))

/** `/library/snapshots/:id` (Git Issue 58, R-14): one snapshot of a language's library, read only; where a published version's provenance leads. */
export function SnapshotPage() {
  const { id = '' } = useParams()
  const api = useApi()
  const result = useAsync(() => api.library.snapshot(id), [api, id])
  return (
    <>
      <PageHeader title="Library snapshot" actions={<RouterLink to="/library">Language library</RouterLink>} />
      {result.status === 'ready' ? (
        <SnapshotView snapshot={result.data} />
      ) : (
        <TitledPanel title={id}>
          {result.status === 'loading' ? (
            <LoadState />
          ) : isNotFound(result.error) || (result.error instanceof ApiError && result.error.status === 400) ? (
            // Trying again can't help: no snapshot has this address.
            <Muted>This snapshot doesn&apos;t exist. Check the address.</Muted>
          ) : (
            <LoadFailure message={`Couldn't load the snapshot: ${errorMessage(result.error)}`} onRetry={result.reload} retryLabel="Try again: load the snapshot" />
          )}
        </TitledPanel>
      )}
    </>
  )
}

function SnapshotView({ snapshot }: { readonly snapshot: LibrarySnapshotDetail }) {
  const names = useLanguageNames()
  const { id, languageCode, createdAt, createdBy, counts, items } = snapshot
  const uiTexts = items.filter((item) => item.type === 'ui_text').length
  const parts = [...ASSET_TYPES.map((type) => `${tabForType(type).label}: ${String(counts[type])}`), ...(uiTexts > 0 ? [`UI text: ${String(uiTexts)}`] : [])]
  return (
    <TitledPanel
      title={id}
      details={
        <>
          {languageNameOf(names.status === 'ready' ? names.data : null, languageCode)} · taken <LocalTime value={createdAt} />
          {createdBy === null ? null : ` by ${createdBy}`}
        </>
      }
    >
      <Typography variant="body2">{parts.join(' · ')}</Typography>
      <Muted>The library as it was then. A snapshot never changes.</Muted>
      {items.length === 0 ? (
        <Muted>The library was empty.</Muted>
      ) : (
        <Table label="Items in the snapshot">
          <TableHeader>
            <TableRow>
              <TableHead>Text</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Key</TableHead>
              <TableHead>Audio fingerprint</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.assetId}>
                <TableCell rowHeader>
                  <span lang={languageCode}>{item.text}</span>
                </TableCell>
                <TableCell>{typeName(item.type)}</TableCell>
                <TableCell>
                  <Code>{item.key}</Code>
                </TableCell>
                <TableCell>{item.audioFingerprint === null ? 'No audio' : <Code>{item.audioFingerprint}</Code>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </TitledPanel>
  )
}
