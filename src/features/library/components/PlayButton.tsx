import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import IconButton from '@mui/material/IconButton'

import type { AudioPlayback } from '../model/useAudioPlayback'

export interface PlayButtonProps {
  /** The item's id: it identifies which item plays. */
  readonly id: string
  /** The item's text, for the accessible name ("Play kitabu"). */
  readonly text: string
  readonly url: string
  readonly playback: AudioPlayback
}

/**
 * A play/pause button for one item of the library, named after it ("Play kitabu" / "Pause kitabu"), so a list of
 * buttons is meaningful to a screen reader (spec 016, FR-011). A failure is shown by the caller, from `playback`.
 */
export function PlayButton({ id, text, url, playback }: PlayButtonProps) {
  const playing = playback.activeId === id && playback.state === 'playing'
  return (
    <IconButton
      size="small"
      aria-label={`${playing ? 'Pause' : 'Play'} ${text}`}
      onClick={() => (playing ? playback.stop() : playback.play(id, url))}
      sx={{ border: 1, borderColor: 'divider' }}
    >
      {playing ? <PauseIcon fontSize="small" /> : <PlayArrowIcon fontSize="small" />}
    </IconButton>
  )
}
