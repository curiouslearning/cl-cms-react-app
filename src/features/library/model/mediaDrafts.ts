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

/** The recordings in the order the panel lists the letter's sounds, those of removed sounds last; else as they came. */
export function inSoundOrder(versions: readonly AudioVersion[], sounds: readonly SoundView[]): readonly AudioVersion[] {
  const place = ({ soundId }: AudioVersion): number => {
    const index = sounds.findIndex((s) => s.id === soundId)
    return index === -1 ? sounds.length : index
  }
  return [...versions].sort((a, b) => place(a) - place(b))
}

/** `versionWhat` of each; the ones that read the same (removed sounds have no name) are numbered: "… (1 of 2)". */
export function versionWhats(versions: readonly AudioVersion[], sounds: readonly SoundView[]): readonly string[] {
  const names = versions.map((version) => versionWhat(version, sounds))
  return names.map((name, index) => {
    const alike = names.filter((other) => other === name).length
    return alike === 1 ? name : `${name} (${String(names.slice(0, index + 1).filter((other) => other === name).length)} of ${String(alike)})`
  })
}

/** Git Issue 39: which recording this is, in words: "Version 2", or for a letter's sound "Sound /k/, version 2". */
export function versionWhat(version: AudioVersion, sounds: readonly SoundView[]): string {
  const number = `ersion ${String(version.version)}`
  if (version.soundId === null) return `V${number}`
  const sound = sounds.find((s) => s.id === version.soundId)
  return sound ? `Sound ${sound.phoneme.label}, v${number}` : `A removed sound, v${number}`
}
