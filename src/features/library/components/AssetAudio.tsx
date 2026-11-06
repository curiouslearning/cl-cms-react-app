import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import { useRef, useState } from 'react'

import type { LibraryAssetDetail } from '@/shared/api'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'

import { formatDuration } from '../model/duration'
import { PanelSection } from './PanelSection'

type State = 'idle' | 'playing' | 'error'

/**
 * A word's, syllable's or sentence's recording (spec 016, FR-016): a native `<audio>` driven by a play/pause button, and
 * its length once the metadata loads, or "No audio yet". The address is the asset's `audioUrl`, which the browser loads
 * with the session.
 */
export function AssetAudio({ asset }: { readonly asset: LibraryAssetDetail }) {
  return (
    <PanelSection title="Audio">
      {asset.audioUrl ? <Player key={asset.audioUrl} url={asset.audioUrl} text={asset.text} /> : <Muted>No audio yet</Muted>}
    </PanelSection>
  )
}

function Player({ url, text }: { readonly url: string; readonly text: string }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [state, setState] = useState<State>('idle')
  const [seconds, setSeconds] = useState<number | null>(null)
  const playing = state === 'playing'

  const toggle = () => {
    const element = audio.current
    if (!element) return
    if (playing) {
      element.pause()
      return
    }
    setState('playing')
    // jsdom and some browsers return nothing from `play()`.
    const started: unknown = element.play()
    if (started instanceof Promise) started.catch(() => setState('error'))
  }

  return (
    <Row>
      <IconButton size="small" aria-label={`${playing ? 'Pause' : 'Play'} audio of ${text}`} onClick={toggle} sx={{ border: 1, borderColor: 'divider' }}>
        {playing ? <PauseIcon fontSize="small" /> : <PlayArrowIcon fontSize="small" />}
      </IconButton>
      <audio
        ref={audio}
        src={url}
        preload="metadata"
        onLoadedMetadata={(e) => setSeconds(e.currentTarget.duration)}
        onPlay={() => setState('playing')}
        onPause={() => setState('idle')}
        onEnded={() => setState('idle')}
        onError={() => setState('error')}
      />
      {seconds !== null && formatDuration(seconds) ? (
        <Box component="span" sx={{ typography: 'mono', color: 'text.secondary' }}>
          {formatDuration(seconds)}
        </Box>
      ) : null}
      {state === 'error' ? <ErrorText>Couldn’t play the audio</ErrorText> : null}
    </Row>
  )
}
