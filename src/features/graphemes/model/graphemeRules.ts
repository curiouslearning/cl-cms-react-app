import type { Grapheme, PhonemeRef, Sound } from '@/shared/api'

/** How a phoneme reads in lists: its label, with the IPA when there is one ("/k/ [k]"). */
export function phonemeText(phoneme: PhonemeRef): string {
  return phoneme.ipa ? `${phoneme.label} [${phoneme.ipa}]` : phoneme.label
}

/** The grapheme's sounds as phoneme labels, in order ("/k/, /s/"); empty without sounds. */
export function soundLabels(grapheme: Grapheme): string {
  return grapheme.sounds.map((s) => s.phoneme.label).join(', ')
}

/** How many of the grapheme's sounds have audio, for the list's audio column. */
export function audioSummary(sounds: readonly Sound[]): string {
  if (sounds.length === 0) return 'no sounds'
  const withAudio = sounds.filter((s) => s.hasAudio).length
  return `${String(withAudio)} of ${String(sounds.length)}`
}

/** The address of a grapheme's page. */
export const detailPath = (id: string) => `/graphemes/${encodeURIComponent(id)}`

/** Why a grapheme text can't be saved, or `null` when it can. */
export function textProblem(text: string): string | null {
  return text.trim() ? null : 'Text is required.'
}
