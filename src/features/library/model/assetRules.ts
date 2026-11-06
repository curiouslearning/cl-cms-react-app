export const MAX_SYLLABLE_LENGTH = 100
export const MAX_SENTENCE_LENGTH = 500
export const MAX_SENTENCE_GLOSS_LENGTH = 500

/** Why a phoneme label can't be saved, or `null` when it can. */
export function phonemeLabelProblem(label: string): string | null {
  return label.trim() ? null : 'Label is required.'
}

/** Why a syllable text can't be saved (1 to 100 characters once trimmed), or `null`. */
export function syllableTextProblem(text: string): string | null {
  const length = text.trim().length
  if (length === 0) return 'Text is required.'
  return length > MAX_SYLLABLE_LENGTH ? `Text must be at most ${String(MAX_SYLLABLE_LENGTH)} characters.` : null
}

/** Why a sentence text can't be saved (1 to 500 characters once trimmed), or `null`. */
export function sentenceTextProblem(text: string): string | null {
  const length = text.trim().length
  if (length === 0) return 'Text is required.'
  return length > MAX_SENTENCE_LENGTH ? `Text must be at most ${String(MAX_SENTENCE_LENGTH)} characters.` : null
}

/** Why a sentence gloss can't be saved (at most 500 characters), or `null`. */
export function sentenceGlossProblem(gloss: string): string | null {
  return gloss.trim().length > MAX_SENTENCE_GLOSS_LENGTH ? `Gloss must be at most ${String(MAX_SENTENCE_GLOSS_LENGTH)} characters.` : null
}
