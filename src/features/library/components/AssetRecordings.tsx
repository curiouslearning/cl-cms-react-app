import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef, useState } from 'react'

import { errorMessage, useApi, type AudioVersion, type LibraryAssetDetail } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Muted, Row } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState } from '@/shared/ui/page'
import { StatusChip } from '@/shared/ui/status-chip'

import { inSoundOrder, versionWhats } from '../model/mediaDrafts'
import { ReviewChip, ReviewHistory } from './AssetReviews'
import { PanelSection } from './PanelSection'
import { useLastReady } from './useLastReady'

interface RecordingsProps {
  readonly asset: LibraryAssetDetail
  /** Shows the review form (editors). */
  readonly editable: boolean
  /** A recording was reviewed: reload the panel, which reads the recordings again. */
  readonly onReviewed: () => void
}

/**
 * Git Issue 39: every recording the item ever had, newest first, to play and compare; the one the apps get is marked in
 * words, and each has its own review state (Git Issue 40). The list is read only when it is opened,
 * and again each time it is opened after that or the panel reads the item again.
 */
export function AssetRecordings(props: RecordingsProps) {
  const { asset } = props
  const [open, setOpen] = useState(false)
  const [opened, setOpened] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const listId = useId()
  if (asset.type === 'phoneme') return null
  const toggle = () => {
    // A hidden player can't be stopped.
    if (open) list.current?.querySelectorAll('audio').forEach((player) => player.pause())
    setOpen(!open)
    setOpened(true)
  }
  return (
    <PanelSection title="Recordings">
      <Row>
        <Button variant="outline" size="sm" aria-expanded={open} aria-controls={open ? listId : undefined} onClick={toggle}>
          {open ? 'Hide recordings' : 'Show recordings'}
        </Button>
      </Row>
      {/* Once opened it stays, hidden when closed, as a review form in it: a draft, and a save still running, are there when it opens again. */}
      {opened ? (
        <Box id={listId} ref={list} sx={{ display: open ? 'block' : 'none' }}>
          <Recordings {...props} open={open} />
        </Box>
      ) : null}
    </PanelSection>
  )
}

function Recordings({ asset, editable, onReviewed, open }: RecordingsProps & { readonly open: boolean }) {
  const api = useApi()
  const result = useAsync(() => api.library.audioVersions(asset.id), [api, asset.id])
  const seen = useRef(asset)
  const { reload } = result
  useEffect(() => {
    if (seen.current === asset) return
    seen.current = asset
    void reload()
  }, [asset, reload])
  const shown = useRef(open)
  useEffect(() => {
    if (open && !shown.current) void reload()
    shown.current = open
  }, [open, reload])
  const recordings = useLastReady(result)
  const failure = result.status === 'error' ? <LoadFailure message={`Couldn't load the recordings: ${errorMessage(result.error)}`} onRetry={reload} /> : null
  if (recordings === null) return failure ?? <LoadState />
  if (recordings.length === 0) return failure ?? <Muted>No recordings yet</Muted>
  const sounds = asset.detail.type === 'grapheme' ? asset.detail.sounds : []
  const versions = inSoundOrder(recordings, sounds)
  const names = versionWhats(versions, sounds)
  return (
    <>
      {failure}
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1.5 }}>
        {versions.map((version, index) => (
          <Box component="li" key={version.id} sx={{ display: 'grid', gap: 0.5, minWidth: 0, overflowWrap: 'anywhere' }}>
            <Recording version={version} what={names[index] ?? ''} />
            <ReviewHistory assetId={asset.id} versionId={version.id} contentMarker={asset.contentMarker} what={names[index] ?? ''} editable={editable} onSaved={onReviewed} />
          </Box>
        ))}
      </Box>
    </>
  )
}

function Recording({ version, what }: { readonly version: AudioVersion; readonly what: string }) {
  return (
    <>
      <Row>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {what}
        </Typography>
        {version.current ? <StatusChip tone="green">Served to the apps</StatusChip> : null}
        <ReviewChip state={version.review.state} />
      </Row>
      {version.review.changedSince ? <Typography variant="body2">Its item changed since this review</Typography> : null}
      {version.note === null ? null : <Typography variant="body2">{version.note}</Typography>}
      <Box component="audio" controls preload="none" src={version.fileUrl} aria-label={what} sx={{ width: '100%', maxWidth: 320 }} />
      <Muted>
        {version.uploadedAt === null ? (
          'From before versions were kept'
        ) : (
          <>
            {version.uploadedBy === null ? 'Uploaded ' : `Uploaded by ${version.uploadedBy}, `}
            <LocalTime value={version.uploadedAt} />
          </>
        )}
      </Muted>
    </>
  )
}
