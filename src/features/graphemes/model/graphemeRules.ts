import type { PhonemeRef } from '@/shared/api'
import { charCount, clean } from '@/shared/lib/text'

export const MAX_GRAPHEME_TEXT = 100

/** How a phoneme reads in lists: its label, with the IPA when there is one ("/k/ [k]"). */
export function phonemeText(phoneme: PhonemeRef): string {
  return phoneme.ipa ? `${phoneme.label} [${phoneme.ipa}]` : phoneme.label
}

/** Why a grapheme text can't be saved (1 to 100 characters once trimmed), or `null` when it can. */
export function textProblem(text: string): string | null {
  const length = charCount(clean(text))
  if (length === 0) return 'Text is required.'
  return length > MAX_GRAPHEME_TEXT ? `Text must be at most ${String(MAX_GRAPHEME_TEXT)} characters.` : null
}
