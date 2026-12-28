import type { AudioVersion, MediaDraft, SoundView } from '@/shared/api'

/**
 * Git Issue 83: what a media draft would change, in words: "Picture", "Recording", or for a letter's sound "Recording of
 * the sound /k/" (or "of a sound" when the panel no longer lists it).
 */
export function draftWhat(draft: MediaDraft, sounds: readonly SoundView[]): string {
  if (draft.field === 'image') return 'Picture'
  if (draft.soundId === null) return 'Recording'
  const sound = sounds.find((s) => s.id === draft.soundId)
  return sound ? `Recording of the sound ${sound.phoneme.label}` : 'Recording of a sound'
}

/** Git Issue 39: which recording this is, in words: "Version 2", or for a letter's sound "Sound /k/, version 2". */
export function versionWhat(version: AudioVersion, sounds: readonly SoundView[]): string {
  const number = `ersion ${String(version.version)}`
  if (version.soundId === null) return `V${number}`
  const sound = sounds.find((s) => s.id === version.soundId)
  return sound ? `Sound ${sound.phoneme.label}, v${number}` : `A removed sound, v${number}`
}
