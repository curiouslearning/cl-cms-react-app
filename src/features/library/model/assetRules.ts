import { charCount, clean } from '@/shared/lib/text'

export const MAX_PHONEME_LENGTH = 100
export const MAX_SYLLABLE_LENGTH = 100
export const MAX_SENTENCE_LENGTH = 500
export const MAX_SENTENCE_GLOSS_LENGTH = 500

/** Why a phoneme label can't be saved (1 to 100 characters once trimmed), or `null` when it can. */
export function phonemeLabelProblem(label: string): string | null {
  const length = charCount(clean(label))
  if (length === 0) return 'Label is required.'
  return length > MAX_PHONEME_LENGTH ? `Label must be at most ${String(MAX_PHONEME_LENGTH)} characters.` : null
}

/** Why a phoneme's IPA can't be saved (optional, at most 100 characters), or `null`. */
export function phonemeIpaProblem(ipa: string): string | null {
  return charCount(clean(ipa)) > MAX_PHONEME_LENGTH ? `IPA must be at most ${String(MAX_PHONEME_LENGTH)} characters.` : null
}

/** Why a syllable text can't be saved (1 to 100 characters once trimmed), or `null`. */
export function syllableTextProblem(text: string): string | null {
  const length = charCount(clean(text))
  if (length === 0) return 'Text is required.'
  return length > MAX_SYLLABLE_LENGTH ? `Text must be at most ${String(MAX_SYLLABLE_LENGTH)} characters.` : null
}

/** Why a sentence text can't be saved (1 to 500 characters once trimmed), or `null`. */
export function sentenceTextProblem(text: string): string | null {
  const length = charCount(clean(text))
  if (length === 0) return 'Text is required.'
  return length > MAX_SENTENCE_LENGTH ? `Text must be at most ${String(MAX_SENTENCE_LENGTH)} characters.` : null
}

/** Why a sentence gloss can't be saved (at most 500 characters), or `null`. */
export function sentenceGlossProblem(gloss: string): string | null {
  return charCount(clean(gloss)) > MAX_SENTENCE_GLOSS_LENGTH ? `Gloss must be at most ${String(MAX_SENTENCE_GLOSS_LENGTH)} characters.` : null
}
