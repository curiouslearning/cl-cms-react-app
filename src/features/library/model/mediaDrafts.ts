import type { MediaDraft, SoundView } from '@/shared/api'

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
