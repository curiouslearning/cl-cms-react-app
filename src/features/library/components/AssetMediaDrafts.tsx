import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useRef, useState } from 'react'

import { ApiError, errorMessage, useApi, type LibraryAssetDetail, type MediaDraft } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { useToast } from '@/shared/ui/toast-context'

import { draftWhat } from '../model/mediaDrafts'
import { PanelSection } from './PanelSection'

// A border and the words carry the state, not colour alone; long emails break instead of widening the panel.
const draftSx = { border: 2, borderColor: 'warning.main', borderRadius: 1, px: 1.5, py: 1, display: 'grid', gap: 0.75, overflowWrap: 'anywhere', minWidth: 0 } as const

/**
 * Git Issue 83: the pictures and recordings an AI client sent for the asset, which the apps are not served until an
 * editor accepts one. Every role sees them; editors get Accept and Discard. Nothing shows when there is none.
 */
export function AssetMediaDrafts({ asset, editable, onReviewed }: { readonly asset: LibraryAssetDetail; readonly editable: boolean; readonly onReviewed: () => void }) {
  if (asset.mediaDrafts.length === 0) return null
  const sounds = asset.detail.type === 'grapheme' ? asset.detail.sounds : []
  return (
    <PanelSection title="Waiting for review">
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1 }}>
        {asset.mediaDrafts.map((draft) => (
          <Box component="li" key={draft.id} sx={draftSx}>
            <Draft draft={draft} what={draftWhat(draft, sounds)} assetText={asset.text} editable={editable} onReviewed={onReviewed} />
          </Box>
        ))}
      </Box>
    </PanelSection>
  )
}

function Draft({ draft, what, assetText, editable, onReviewed }: { readonly draft: MediaDraft; readonly what: string; readonly assetText: string; readonly editable: boolean; readonly onReviewed: () => void }) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const [busy, setBusy] = useState<'accepting' | 'discarding' | null>(null)
  const [stale, setStale] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)
  // Two drafts on one item (a picture and a recording) get buttons told apart by name: "Accept the recording of map".
  const named = `the ${what.charAt(0).toLowerCase()}${what.slice(1)} of ${assetText}`

  const run = async (kind: 'accepting' | 'discarding', action: () => Promise<void>) => {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(kind)
    setStale(false)
    setError(null)
    try {
      await action()
    } catch (e) {
      // 409: reviewed meanwhile or replaced by a newer draft; 404: the draft or its item is gone.
      if (e instanceof ApiError && (e.status === 409 || e.status === 404)) setStale(true)
      else setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }

  const accept = () =>
    run('accepting', async () => {
      await api.library.acceptMediaDraft(draft.id)
      toast.show('Draft accepted: it is now the file the apps get')
      onReviewed()
    })
  const discard = async () => {
    if (inFlight.current) return
    const ok = await confirm({
      title: 'Discard this draft?',
      description: 'The item keeps the file it has now. The draft is not served and cannot be accepted afterwards.',
      confirmLabel: 'Discard draft',
      destructive: true,
    })
    if (!ok) return
    await run('discarding', async () => {
      await api.library.discardMediaDraft(draft.id)
      toast.show('Draft discarded')
      onReviewed()
    })
  }

  return (
    <>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {what}
      </Typography>
      <Typography variant="body2">Not served to the apps until accepted</Typography>
      {draft.field === 'image' ? (
        <Box component="img" src={draft.fileUrl} alt={`Picture waiting for review: ${assetText}`} sx={{ maxWidth: '100%', maxHeight: 160, objectFit: 'contain', justifySelf: 'start' }} />
      ) : (
        <Box component="audio" controls preload="none" src={draft.fileUrl} aria-label="Recording waiting for review" sx={{ width: '100%', maxWidth: 320 }} />
      )}
      {draft.note === null ? null : <Typography variant="body2">{draft.note}</Typography>}
      <Muted>
        Sent by {draft.createdBy} with a token, <LocalTime value={draft.createdAt} />
      </Muted>
      {editable ? (
        <Row>
          <Button size="sm" aria-label={busy === 'accepting' ? `Accepting ${named}…` : `Accept ${named}`} aria-disabled={busy !== null || undefined} onClick={busy ? undefined : () => void accept()}>
            {busy === 'accepting' ? 'Accepting…' : 'Accept'}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            aria-label={busy === 'discarding' ? `Discarding ${named}…` : `Discard ${named}`}
            aria-disabled={busy !== null || undefined}
            onClick={busy ? undefined : () => void discard()}
          >
            {busy === 'discarding' ? 'Discarding…' : 'Discard'}
          </Button>
        </Row>
      ) : (
        <Muted>An editor accepts or discards it.</Muted>
      )}
      {stale ? (
        <Box role="alert" sx={{ display: 'grid', gap: 0.5 }}>
          <ErrorText>This draft is no longer waiting for review: someone reviewed it, or a newer one replaced it.</ErrorText>
          <Row>
            <Button variant="outline" size="sm" onClick={onReviewed}>
              Reload
            </Button>
          </Row>
        </Box>
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </>
  )
}
