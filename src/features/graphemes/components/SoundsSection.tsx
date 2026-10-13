import Box from '@mui/material/Box'
import { useEffect, useRef, useState } from 'react'

import { errorMessage, useApi, type Grapheme, type Sound } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { MediaFile } from '@/shared/ui/media-file'
import { useToast } from '@/shared/ui/toast-context'

import { phonemeText } from '../model/graphemeRules'
import { AddSoundForm } from './AddSoundForm'

export interface SoundsSectionProps {
  readonly grapheme: Grapheme
  readonly editable: boolean
  readonly onChange: (grapheme: Grapheme) => void
}

/**
 * A grapheme's sounds (spec 007, US3): each with its phoneme and audio (play, upload, replace, remove), removable
 * when no word uses it; editors add sounds below. Audio addresses carry a counter bumped by every audio change, as
 * the contract's sound has no `updatedAt` (research R4).
 */
export function SoundsSection({ grapheme, editable, onChange }: SoundsSectionProps) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const [error, setError] = useState<string | null>(null)
  const [audioRevision, setAudioRevision] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  // A removed sound takes its focused button with it: focus moves to the section's heading (T024).
  const focusHeading = useRef(false)
  useEffect(() => {
    if (!focusHeading.current) return
    focusHeading.current = false
    heading.current?.focus()
  })

  /** The grapheme with `sounds` changed, without reading it again (the answers carry the data, T020). */
  const withSounds = (sounds: readonly Sound[]) => onChange({ ...grapheme, sounds })
  const replace = (next: Sound) => withSounds(grapheme.sounds.map((s) => (s.id === next.id ? next : s)))
  const name = (sound: Sound) => `${grapheme.text} (${sound.phoneme.label})`

  const remove = async (sound: Sound) => {
    const ok = await confirm({
      title: `Remove the sound ${name(sound)}?`,
      description: 'Its audio is deleted with it. The phoneme stays in the language.',
      confirmLabel: 'Remove',
      destructive: true,
    })
    if (!ok) return
    setError(null)
    try {
      await api.graphemes.removeSound(grapheme.id, sound.id)
      focusHeading.current = true
      withSounds(grapheme.sounds.filter((s) => s.id !== sound.id))
      toast.show(`Sound ${name(sound)} removed`)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const audioChanged = (sound: Sound, message: string) => {
    setAudioRevision((r) => r + 1)
    replace(sound)
    toast.show(message)
  }

  return (
    <Card aria-labelledby="grapheme-sounds-title">
      <CardTitle id="grapheme-sounds-title" ref={heading} tabIndex={-1}>
        Sounds
      </CardTitle>
      {grapheme.sounds.length === 0 ? (
        <Muted>No sounds yet{editable ? ' — add one below.' : '.'}</Muted>
      ) : (
        <Box component="ul" aria-label={`Sounds of "${grapheme.text}"`} sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
          {grapheme.sounds.map((sound) => (
            <Box
              component="li"
              key={sound.id}
              aria-label={`Sound ${phonemeText(sound.phoneme)}`}
              sx={{ display: 'grid', gap: 0.75, border: 1, borderColor: 'divider', borderRadius: 1, p: 1.25 }}
            >
              <Row>
                <Box component="span" sx={{ fontWeight: 600 }}>
                  {phonemeText(sound.phoneme)}
                </Box>
                {editable ? (
                  <Box sx={{ ml: 'auto' }}>
                    <Button variant="ghost" size="sm" aria-label={`Remove sound ${name(sound)}`} onClick={() => void remove(sound)}>
                      Remove sound
                    </Button>
                  </Box>
                ) : null}
              </Row>
              <MediaFile
                kind="audio"
                label={`audio of ${name(sound)}`}
                url={sound.hasAudio ? api.graphemes.soundAudioUrl(grapheme.id, sound.id, `${grapheme.updatedAt}-${String(audioRevision)}`) : null}
                editable={editable}
                onUpload={async (file) => {
                  audioChanged(await api.graphemes.uploadSoundAudio(grapheme.id, sound.id, file), 'Audio saved')
                }}
                onRemove={async () => {
                  await api.graphemes.removeSoundAudio(grapheme.id, sound.id)
                  audioChanged({ ...sound, hasAudio: false }, 'Audio removed')
                }}
              />
            </Box>
          ))}
        </Box>
      )}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {editable ? <AddSoundForm grapheme={grapheme} onAdded={(sound) => withSounds([...grapheme.sounds, sound])} /> : null}
    </Card>
  )
}
