import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react'

import { errorMessage, useApi, type LibraryAssetDetail } from '@/shared/api'
import { acceptFor, checkFile } from '@/shared/lib/media'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ContentText } from '@/shared/ui/content-text'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { NoteField } from '@/shared/ui/note-field'
import { useToast } from '@/shared/ui/toast-context'

import { formatDuration } from '../model/duration'
import type { AudioPlayback } from './useAudioPlayback'
import { PanelSection } from './PanelSection'

/**
 * A word's, syllable's or sentence's recording (spec 016, FR-016): a native `<audio>` driven by a play/pause button, and
 * its length once the metadata loads, or "No audio yet". The address is the asset's `audioUrl`, which the browser loads
 * with the session.
 */
export function AssetAudio({ asset, playback, editable = false, onChanged }: { readonly asset: LibraryAssetDetail; readonly playback: AudioPlayback; readonly editable?: boolean; readonly onChanged?: () => void }) {
  return (
    <PanelSection title="Audio">
      {asset.audioUrl ? <Player key={asset.audioUrl} id={asset.id} url={asset.audioUrl} text={asset.text} playback={playback} /> : <Muted>No audio yet</Muted>}
      {editable ? <AudioActions asset={asset} onChanged={onChanged ?? (() => undefined)} /> : null}
    </PanelSection>
  )
}

type Busy = 'uploading' | 'removing' | null

/**
 * Upload or replace the recording (`PUT …/audio`, the file checked for type and 5 MB first) and remove it after a
 * confirmation (spec 016, FR-024). A note typed first goes with the recording (Git Issue 39). A refused file or a failed request is explained next to the buttons.
 */
function AudioActions({ asset, onChanged }: { readonly asset: LibraryAssetDetail; readonly onChanged: () => void }) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const errorId = useId()
  const input = useRef<HTMLInputElement>(null)
  const uploadButton = useRef<HTMLButtonElement>(null)
  const [busy, setBusy] = useState<Busy>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const has = asset.audioState === 'linked' && asset.audioUrl !== null
  // After a removal the Remove button goes away once the panel has reloaded: focus moves to Upload then.
  const focusUpload = useRef(false)
  useEffect(() => {
    if (!focusUpload.current || has) return
    focusUpload.current = false
    uploadButton.current?.focus()
  }, [has])

  const upload = (file: File, said: string | undefined): Promise<unknown> => {
    switch (asset.type) {
      case 'word':
        return api.words.uploadAudio(asset.id, file, said)
      case 'syllable':
        return api.syllables.uploadAudio(asset.id, file, said)
      case 'sentence':
        return api.sentences.uploadAudio(asset.id, file, said)
      case 'grapheme':
      case 'phoneme':
        return Promise.reject(new Error('Letters and phonemes keep their audio on their sounds.'))
      default: {
        const exhaustive: never = asset.type
        return exhaustive
      }
    }
  }

  const removeFile = (): Promise<void> => {
    switch (asset.type) {
      case 'word':
        return api.words.removeAudio(asset.id)
      case 'syllable':
        return api.syllables.removeAudio(asset.id)
      case 'sentence':
        return api.sentences.removeAudio(asset.id)
      case 'grapheme':
      case 'phoneme':
        return Promise.reject(new Error('Letters and phonemes keep their audio on their sounds.'))
      default: {
        const exhaustive: never = asset.type
        return exhaustive
      }
    }
  }

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Lets the same file be picked again after a failure.
    event.target.value = ''
    if (!file || busy) return
    const refused = checkFile(file, 'audio')
    setProblem(refused)
    if (refused) return
    setBusy('uploading')
    try {
      await upload(file, note.trim() || undefined)
      // What was typed while it uploaded is for the next one.
      setNote((now) => (now === note ? '' : now))
      toast.show('Audio saved')
      onChanged()
    } catch (error) {
      setProblem(errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    if (busy) return
    const ok = await confirm({ title: (
        <>
          {'Remove the audio of "'}
          <ContentText lang={asset.languageCode}>{asset.text}</ContentText>
          {'"?'}
        </>
      ), description: 'The apps stop getting it. The recording is kept.', confirmLabel: 'Remove', destructive: true })
    if (!ok) return
    setProblem(null)
    setBusy('removing')
    try {
      await removeFile()
      focusUpload.current = true
      toast.show('Audio removed')
      onChanged()
    } catch (error) {
      setProblem(errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Box sx={{ display: 'grid', gap: 0.75 }}>
      <NoteField label="Note about the recording (optional)" value={note} onChange={setNote} />
      <Row>
        <Button
          ref={uploadButton}
          variant="outline"
          size="sm"
          aria-disabled={busy !== null || undefined}
          aria-describedby={problem ? errorId : undefined}
          onClick={() => {
            if (!busy) input.current?.click()
          }}
        >
          {has ? 'Replace audio' : 'Upload audio'}
        </Button>
        {has ? (
          <Button variant="ghost" size="sm" aria-disabled={busy !== null || undefined} onClick={() => void remove()}>
            Remove audio
          </Button>
        ) : null}
        <input ref={input} type="file" hidden accept={acceptFor('audio')} aria-label={`Choose the audio of ${asset.text} file`} onChange={(e) => void pick(e)} />
        {busy ? (
          <Muted>
            <span role="status">{busy === 'uploading' ? 'Uploading…' : 'Removing…'}</span>
          </Muted>
        ) : null}
      </Row>
      {problem ? <ErrorText id={errorId}>{problem}</ErrorText> : null}
    </Box>
  )
}

function Player({ id, url, text, playback }: { readonly id: string; readonly url: string; readonly text: string; readonly playback: AudioPlayback }) {
  const [seconds, setSeconds] = useState<number | null>(null)
  const mine = playback.activeId === id
  const playing = mine && playback.state === 'playing'
  const failed = mine && playback.state === 'error'

  return (
    <Row>
      <IconButton
        size="small"
        aria-label={`${playing ? 'Pause' : 'Play'} audio of ${text}`}
        onClick={() => (playing ? playback.stop() : playback.play(id, url))}
        sx={{ border: 1, borderColor: 'divider' }}
      >
        {playing ? <PauseIcon fontSize="small" /> : <PlayArrowIcon fontSize="small" />}
      </IconButton>
      {/* Only for the length: playing goes through the shared playback, so one sound plays at a time (FR-012). */}
      <audio src={url} preload="metadata" onLoadedMetadata={(e) => setSeconds(e.currentTarget.duration)} />
      {seconds !== null && formatDuration(seconds) ? (
        <Box component="span" sx={{ typography: 'mono', color: 'text.secondary' }}>
          {formatDuration(seconds)}
        </Box>
      ) : null}
      {/* Always mounted, so the message is announced when it appears. */}
      <Typography role="status" variant="body2" color="error" sx={{ fontWeight: 600 }}>
        {failed ? 'Couldn’t play the audio' : null}
      </Typography>
    </Row>
  )
}
