import type { PhonemeRef } from '@/shared/api'

/** How a phoneme reads in lists: its label, with the IPA when there is one ("/k/ [k]"). */
export function phonemeText(phoneme: PhonemeRef): string {
  return phoneme.ipa ? `${phoneme.label} [${phoneme.ipa}]` : phoneme.label
}

/** Why a grapheme text can't be saved, or `null` when it can. */
export function textProblem(text: string): string | null {
  return text.trim() ? null : 'Text is required.'
}
