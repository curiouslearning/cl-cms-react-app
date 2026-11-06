import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'

import type { LibraryAssetDetail, SoundView } from '@/shared/api'
import { Muted } from '@/shared/ui/layout'
import { StatusChip } from '@/shared/ui/status-chip'

import type { AudioPlayback } from '../model/useAudioPlayback'
import { PanelSection } from './PanelSection'
import { PlayButton } from './PlayButton'

const phonemeText = (sound: SoundView) => (sound.phoneme.ipa ? `${sound.phoneme.label} [${sound.phoneme.ipa}]` : sound.phoneme.label)

function SoundLine({ sound, name, primary, playback }: { readonly sound: SoundView; readonly name: string; readonly primary: string; readonly playback: AudioPlayback }) {
  return (
    <Stack component="li" direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
      <Box component="span" sx={{ fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>
        {primary}
      </Box>
      <StatusChip tone={sound.hasAudio ? 'green' : 'amber'}>{sound.hasAudio ? 'Audio linked' : 'Audio missing'}</StatusChip>
      {sound.audioUrl ? <PlayButton id={sound.id} text={name} url={sound.audioUrl} playback={playback} /> : null}
    </Stack>
  )
}

/**
 * What a grapheme, phoneme or word is made of (spec 016, FR-017): a grapheme's sounds (phoneme and whether it has
 * audio, each playable) with how many have audio; the sounds that use a phoneme; a word's segments in order.
 */
export function AssetSounds({ asset, playback }: { readonly asset: LibraryAssetDetail; readonly playback: AudioPlayback }) {
  const { detail } = asset
  switch (detail.type) {
    case 'grapheme': {
      const withAudio = detail.sounds.filter((s) => s.hasAudio).length
      return (
        <PanelSection title="Sounds">
          {detail.sounds.length === 0 ? (
            <Muted>No sounds yet</Muted>
          ) : (
            <>
              <Muted>{`${String(withAudio)} of ${String(detail.sounds.length)} sounds have audio`}</Muted>
              <Stack component="ul" sx={{ m: 0, p: 0, listStyle: 'none', gap: 0.75 }}>
                {detail.sounds.map((s) => (
                  <SoundLine key={s.id} sound={s} name={`${s.graphemeText} ${s.phoneme.label}`} primary={phonemeText(s)} playback={playback} />
                ))}
              </Stack>
            </>
          )}
        </PanelSection>
      )
    }
    case 'phoneme':
      return (
        <PanelSection title="Sounds that use it">
          {detail.sounds.length === 0 ? (
            <Muted>No letter uses it yet</Muted>
          ) : (
            <Stack component="ul" sx={{ m: 0, p: 0, listStyle: 'none', gap: 0.75 }}>
              {detail.sounds.map((s) => (
                <SoundLine key={s.id} sound={s} name={`${s.graphemeText} ${s.phoneme.label}`} primary={s.graphemeText} playback={playback} />
              ))}
            </Stack>
          )}
        </PanelSection>
      )
    case 'word':
      return (
        <PanelSection title="Segments">
          {detail.segments.length === 0 ? (
            <Muted>No segments</Muted>
          ) : (
            <Stack component="ol" sx={{ m: 0, p: 0, listStyle: 'none', gap: 0.75 }}>
              {detail.segments.map((seg) => (
                <SoundLine key={`${String(seg.position)}-${seg.sound.id}`} sound={seg.sound} name={`${seg.sound.graphemeText} ${seg.sound.phoneme.label}`} primary={`${seg.sound.graphemeText} · ${phonemeText(seg.sound)}`} playback={playback} />
              ))}
            </Stack>
          )}
        </PanelSection>
      )
    case 'syllable':
    case 'sentence':
      return null
    default: {
      const exhaustive: never = detail
      return exhaustive
    }
  }
}
