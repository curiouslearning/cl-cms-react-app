import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode, Ref } from 'react'

import { errorMessage, isNotFound, useApi, type LibraryAssetDetail } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'
import { StatusChip } from '@/shared/ui/status-chip'

import { nounOf } from '../model/assetTypes'
import { secondLine } from '../model/rowText'
import type { AudioPlayback } from '../model/useAudioPlayback'
import { AssetAudio } from './AssetAudio'
import { AssetSounds } from './AssetSounds'
import { AssetUsedBy } from './AssetUsedBy'

export interface AssetDetailProps {
  /** The selected asset's id; `null` when nothing is selected. */
  readonly assetId: string | null
  /** Changing it loads the asset again (after an edit or an audio change). */
  readonly refresh?: number
  readonly playback: AudioPlayback
  /** Clears the selection (the "no longer exists" state). */
  readonly onClear: () => void
  readonly usedByHeadingRef?: Ref<HTMLHeadingElement>
  /** More sections, appended to the column (the actions; later features). */
  readonly children?: ReactNode
}

/** The panel beside the list (spec 016, FR-014 to FR-020): the selected asset as a column of independent sections. */
export function AssetDetail({ assetId, ...rest }: AssetDetailProps) {
  if (assetId === null) return <Typography color="text.secondary">Select an item to see its details.</Typography>
  return <Loaded key={assetId} assetId={assetId} {...rest} />
}

function Loaded({ assetId, refresh = 0, playback, onClear, usedByHeadingRef, children }: AssetDetailProps & { readonly assetId: string }) {
  const api = useApi()
  const result = useAsync(() => api.library.asset(assetId), [api, assetId, refresh])
  if (result.status === 'error') {
    if (isNotFound(result.error)) {
      return (
        <Stack sx={{ gap: 1, alignItems: 'flex-start' }}>
          <Typography>This item no longer exists</Typography>
          <Button variant="outline" size="sm" onClick={onClear}>
            Clear selection
          </Button>
        </Stack>
      )
    }
    return <LoadFailure message={`Couldn't load the item: ${errorMessage(result.error)}`} onRetry={result.reload} />
  }
  if (result.status === 'loading') return <LoadState />
  const asset = result.data
  return (
    <Stack sx={{ gap: 2.5 }}>
      <Header asset={asset} />
      {asset.type === 'word' || asset.type === 'syllable' || asset.type === 'sentence' ? <AssetAudio asset={asset} /> : null}
      <AssetSounds asset={asset} playback={playback} />
      <AssetUsedBy asset={asset} {...(usedByHeadingRef ? { headingRef: usedByHeadingRef } : {})} />
      {children}
    </Stack>
  )
}

function Header({ asset }: { readonly asset: LibraryAssetDetail }) {
  const second = secondLine(asset)
  return (
    <Box component="header" sx={{ display: 'grid', gap: 0.5 }}>
      <Typography variant="caption" color="text.secondary">
        {`${nounOf(asset.type)} · `}
        <Box component="span" sx={{ typography: 'mono' }}>
          {asset.key}
        </Box>
      </Typography>
      <Typography component="h3" variant="h2" sx={{ fontSize: '1.75rem', overflowWrap: 'anywhere' }}>
        {asset.text}
      </Typography>
      {second ? <Muted>{second}</Muted> : null}
      {asset.tags.length > 0 ? (
        <Stack component="ul" direction="row" aria-label="Tags" sx={{ m: 0, p: 0, listStyle: 'none', flexWrap: 'wrap', gap: 0.5 }}>
          {asset.tags.map((tag) => (
            <li key={tag}>
              <StatusChip tone="grey">{tag}</StatusChip>
            </li>
          ))}
        </Stack>
      ) : null}
    </Box>
  )
}
