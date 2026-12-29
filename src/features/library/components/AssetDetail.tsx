import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'

import { errorMessage, isNotFound, useApi, type LibraryAssetDetail } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { ContentText } from '@/shared/ui/content-text'
import { Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'
import { StatusChip } from '@/shared/ui/status-chip'
import { VISUALLY_HIDDEN } from '@/shared/ui/visually-hidden'

import { nounOf } from '../model/assetTypes'
import { hasSecondLine } from '../model/rowText'
import type { AudioPlayback } from './useAudioPlayback'
import { useLastReady } from './useLastReady'
import { AssetAudio } from './AssetAudio'
import { AssetMediaDrafts } from './AssetMediaDrafts'
import { AssetRecordings } from './AssetRecordings'
import { AssetReviewStatus } from './AssetReviews'
import { AssetSounds } from './AssetSounds'
import { AssetUsedBy } from './AssetUsedBy'
import { SecondLine } from './SecondLine'

export interface AssetDetailProps {
  /** The selected asset's id; `null` when nothing is selected. */
  readonly assetId: string | null
  /** Changing it loads the asset again (after an edit or an audio change). */
  readonly refresh?: number
  readonly playback: AudioPlayback
  /**
   * Set when the item was selected by keyboard: once it has loaded, focus moves to its heading and "Details: <text>" is
   * announced. `n` tells one request from the next; a mouse selection leaves it `null`.
   */
  readonly focusRequest?: { readonly id: string; readonly n: number } | null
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
  // Always mounted, so a screen reader hears a change to it.
  const [announcement, setAnnouncement] = useState('')
  return (
    <>
      <Box role="status" sx={VISUALLY_HIDDEN}>
        {announcement}
      </Box>
      {assetId === null ? (
        <Typography color="textSecondary">Select an item to see its details.</Typography>
      ) : (
        <Loaded key={assetId} assetId={assetId} onAnnounce={setAnnouncement} {...rest} />
      )}
    </>
  )
}

function Loaded({ assetId, refresh = 0, playback, focusRequest = null, onAnnounce, onClear, usedByHeadingRef, editable = false, onChanged, children }: AssetDetailProps & { readonly assetId: string; readonly onAnnounce: (text: string) => void }) {
  const api = useApi()
  const result = useAsync(() => api.library.asset(assetId), [api, assetId])
  const asset = useLastReady(result)
  // A change elsewhere (an edit, an audio upload) reloads the asset, keeping the panel's content on screen meanwhile.
  const seen = useRef(refresh)
  const { reload } = result
  useEffect(() => {
    if (seen.current === refresh) return
    seen.current = refresh
    reload()
  }, [refresh, reload])
  const heading = useRef<HTMLHeadingElement>(null)
  const handled = useRef<number | null>(null)
  const loadedText = result.status === 'ready' ? result.data.text : null
  useEffect(() => {
    if (loadedText === null || focusRequest === null || focusRequest.id !== assetId || handled.current === focusRequest.n) return
    handled.current = focusRequest.n
    heading.current?.focus()
    onAnnounce(`Details: ${loadedText}`)
  }, [loadedText, focusRequest, assetId, onAnnounce])
  if (result.status === 'error' && isNotFound(result.error)) {
    return (
      <Stack sx={{ gap: 1, alignItems: 'flex-start' }}>
        <Typography>This item no longer exists</Typography>
        <Button variant="outline" size="sm" onClick={onClear}>
          Clear selection
        </Button>
      </Stack>
    )
  }
  const failure = result.status === 'error' ? <LoadFailure message={`Couldn't load the item: ${errorMessage(result.error)}`} onRetry={result.reload} /> : null
  if (asset === null) return failure ?? <LoadState />
  const changed = () => {
    reload()
    onChanged?.()
  }
  return (
    <Stack sx={{ gap: 2.5 }}>
      {failure}
      <Header asset={asset} headingRef={heading} />
      {asset.type === 'word' || asset.type === 'syllable' || asset.type === 'sentence' ? <AssetAudio asset={asset} playback={playback} editable={editable} {...(onChanged ? { onChanged } : {})} /> : null}
      <AssetSounds asset={asset} playback={playback} />
      <AssetReviewStatus asset={asset} editable={editable} onSaved={changed} />
      <AssetRecordings asset={asset} editable={editable} onReviewed={changed} />
      <AssetMediaDrafts
        asset={asset}
        editable={editable}
        onReviewed={() => {
          // The section (and the button that had focus) goes once the draft is reviewed: focus the panel's heading.
          heading.current?.focus()
          changed()
        }}
      />
      <AssetUsedBy asset={asset} {...(usedByHeadingRef ? { headingRef: usedByHeadingRef } : {})} />
      {typeof children === 'function' ? children(asset) : children}
    </Stack>
  )
}

function Header({ asset, headingRef }: { readonly asset: LibraryAssetDetail; readonly headingRef: Ref<HTMLHeadingElement> }) {
  const second = hasSecondLine(asset)
  return (
    <Box component="header" sx={{ display: 'grid', gap: 0.5 }}>
      <Typography variant="caption" color="textSecondary">
        {`${nounOf(asset.type)} · `}
        <Box component="span" sx={{ typography: 'mono' }}>
          {asset.key}
        </Box>
      </Typography>
      <Typography component="h3" variant="h2" ref={headingRef} tabIndex={-1} sx={{ fontSize: '1.75rem', overflowWrap: 'anywhere' }}>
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
