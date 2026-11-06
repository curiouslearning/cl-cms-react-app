import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, type ReactNode, type Ref } from 'react'

import { errorMessage, isNotFound, useApi, type LibraryAssetDetail } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { ContentText } from '@/shared/ui/content-text'
import { Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'
import { StatusChip } from '@/shared/ui/status-chip'

import { nounOf } from '../model/assetTypes'
import { hasSecondLine } from '../model/rowText'
import type { AudioPlayback } from '../model/useAudioPlayback'
import { AssetAudio } from './AssetAudio'
import { AssetSounds } from './AssetSounds'
import { AssetUsedBy } from './AssetUsedBy'
import { SecondLine } from './SecondLine'

export interface AssetDetailProps {
  /** The selected asset's id; `null` when nothing is selected. */
  readonly assetId: string | null
  /** Changing it loads the asset again (after an edit or an audio change). */
  readonly refresh?: number
  readonly playback: AudioPlayback
  /** Clears the selection (the "no longer exists" state). */
  readonly onClear: () => void
  readonly usedByHeadingRef?: Ref<HTMLHeadingElement>
  /** Shows the audio's upload, replace and remove buttons (editors). */
  readonly editable?: boolean
  /** Something about the asset changed (its audio): reload its row and panel. */
  readonly onChanged?: () => void
  /** More sections, appended to the column (the actions; later features); a function gets the loaded asset. */
  readonly children?: ReactNode | ((asset: LibraryAssetDetail) => ReactNode)
}

/** The panel beside the list (spec 016, FR-014 to FR-020): the selected asset as a column of independent sections. */
export function AssetDetail({ assetId, ...rest }: AssetDetailProps) {
  if (assetId === null) return <Typography color="textSecondary">Select an item to see its details.</Typography>
  return <Loaded key={assetId} assetId={assetId} {...rest} />
}

function Loaded({ assetId, refresh = 0, playback, onClear, usedByHeadingRef, editable = false, onChanged, children }: AssetDetailProps & { readonly assetId: string }) {
  const api = useApi()
  const result = useAsync(() => api.library.asset(assetId), [api, assetId])
  // A change elsewhere (an edit, an audio upload) reloads the asset, keeping the panel's content on screen meanwhile.
  const seen = useRef(refresh)
  const { reload } = result
  useEffect(() => {
    if (seen.current === refresh) return
    seen.current = refresh
    reload()
  }, [refresh, reload])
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
      {asset.type === 'word' || asset.type === 'syllable' || asset.type === 'sentence' ? <AssetAudio asset={asset} editable={editable} {...(onChanged ? { onChanged } : {})} /> : null}
      <AssetSounds asset={asset} playback={playback} />
      <AssetUsedBy asset={asset} {...(usedByHeadingRef ? { headingRef: usedByHeadingRef } : {})} />
      {typeof children === 'function' ? children(asset) : children}
    </Stack>
  )
}

function Header({ asset }: { readonly asset: LibraryAssetDetail }) {
  const second = hasSecondLine(asset)
  return (
    <Box component="header" sx={{ display: 'grid', gap: 0.5 }}>
      <Typography variant="caption" color="textSecondary">
        {`${nounOf(asset.type)} · `}
        <Box component="span" sx={{ typography: 'mono' }}>
          {asset.key}
        </Box>
      </Typography>
      <Typography component="h3" variant="h2" sx={{ fontSize: '1.75rem', overflowWrap: 'anywhere' }}>
        <ContentText lang={asset.languageCode}>{asset.text}</ContentText>
      </Typography>
      {second ? (
        <Muted>
          <SecondLine asset={asset} />
        </Muted>
      ) : null}
      {asset.tags.length > 0 ? (
        <Stack component="ul" direction="row" aria-label="Tags" sx={{ m: 0, p: 0, listStyle: 'none', flexWrap: 'wrap', gap: 0.5 }}>
          {asset.tags.map((tag) => (
            <li key={tag}>
              <StatusChip tone="grey">
                <ContentText lang={asset.languageCode}>{tag}</ContentText>
              </StatusChip>
            </li>
          ))}
        </Stack>
      ) : null}
    </Box>
  )
}
