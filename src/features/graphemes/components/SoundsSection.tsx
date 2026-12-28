import Box from '@mui/material/Box'
import { useEffect, useRef, useState } from 'react'

import { errorMessage, useApi, type Grapheme, type Sound, type Usage } from '@/shared/api'
import { referencedCountOf } from '@/shared/api/schemaErrors'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { MediaFile } from '@/shared/ui/media-file'
import { ReferencedNotice } from '@/shared/ui/referenced-notice'
import { UsageList } from '@/shared/ui/usage-list'
import { useToast } from '@/shared/ui/toast-context'

import { phonemeText } from '../model/graphemeRules'
import { AddSoundForm } from './AddSoundForm'

export interface SoundsSectionProps {
  readonly grapheme: Grapheme
  readonly editable: boolean
  /** Applies a change to the latest grapheme (T029). */
  readonly onChange: (update: (current: Grapheme) => Grapheme) => void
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
  // A removal refused because contents reference the sound or its grapheme (spec 013, US7 scenario 3).
  const [refused, setRefused] = useState<{ readonly soundId: string; readonly count: number; readonly usages: readonly Usage[] | null } | null>(null)
  const [audioRevision, setAudioRevision] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  // A removed sound takes its focused button with it: focus moves to the section's heading (T024).
  const focusHeading = useRef(false)
  useEffect(() => {
    if (!focusHeading.current) return
    focusHeading.current = false
    heading.current?.focus()
  })

  /**
   * Changes the latest list of sounds, without reading the grapheme again (the answers carry the data, T020). It
   * works on the list as it is when the answer arrives, not as it was when the action started, so a slow upload
   * doesn't drop a sound added meanwhile (T029).
   */
  const withSounds = (change: (sounds: readonly Sound[]) => readonly Sound[]) => onChange((g) => ({ ...g, sounds: change(g.sounds) }))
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
    setRefused(null)
    try {
      await api.graphemes.removeSound(grapheme.id, sound.id)
      focusHeading.current = true
      withSounds((sounds) => sounds.filter((s) => s.id !== sound.id))
      toast.show(`Sound ${name(sound)} removed`)
    } catch (e) {
      const count = referencedCountOf(e)
      if (count !== null) setRefused({ soundId: sound.id, count, usages: null })
      else setError(errorMessage(e))
    }
  }

  /** Loads where a refused sound is used, listed under it. */
  const showUsages = async (soundId: string) => {
    try {
      const usages = await api.graphemes.soundUsages(grapheme.id, soundId)
      setRefused((r) => (r && r.soundId === soundId ? { ...r, usages } : r))
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  /** Sets one sound's audio state in the latest list (T029). */
  const audioChanged = (soundId: string, hasAudio: boolean, message: string) => {
    setAudioRevision((r) => r + 1)
    withSounds((sounds) => sounds.map((s) => (s.id === soundId ? { ...s, hasAudio } : s)))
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
                noted
                onUpload={async (file, note) => {
                  const saved = await api.graphemes.uploadSoundAudio(grapheme.id, sound.id, file, note)
                  audioChanged(saved.id, saved.hasAudio, 'Audio saved')
                }}
                onRemove={async () => {
                  await api.graphemes.removeSoundAudio(grapheme.id, sound.id)
                  audioChanged(sound.id, false, 'Audio removed')
                }}
              />
              {refused?.soundId === sound.id ? (
                <>
                  <ReferencedNotice what={`The sound ${name(sound)}`} count={refused.count} onShow={refused.usages ? undefined : () => void showUsages(sound.id)} />
                  {refused.usages ? <UsageList usages={refused.usages} label={`Where the sound ${name(sound)} is used`} /> : null}
                </>
              ) : null}
            </Box>
          ))}
        </Box>
      )}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {editable ? <AddSoundForm grapheme={grapheme} onAdded={(sound) => withSounds((sounds) => [...sounds, sound])} /> : null}
    </Card>
  )
}
