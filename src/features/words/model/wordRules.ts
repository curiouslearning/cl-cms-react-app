import { charCount, clean, truncate } from '@/shared/lib/text'

export const MAX_WORD_TEXT = 100

/** Why a word text can't be saved (1 to 100 characters once trimmed), or `null` when it can. */
export function wordTextProblem(text: string): string | null {
  const length = charCount(clean(text))
  if (length === 0) return 'Text is required.'
  return length > MAX_WORD_TEXT ? `Text must be at most ${String(MAX_WORD_TEXT)} characters.` : null
}

export const MAX_GLOSS = 500
export const MAX_TAGS = 20
export const MAX_TAG_LENGTH = 40

/** The tags typed as a comma-separated list: trimmed and in NFC, empty entries dropped. */
export function parseTags(text: string): string[] {
  return text
    .split(',')
    .map(clean)
    .filter((tag) => tag !== '')
}

/** A list of tags as the form shows it ("animal, pets"). */
export const tagsText = (tags: readonly string[]): string => tags.join(', ')

/** Why a gloss can't be saved, or `null` when it can (at most 500 characters). */
export function glossProblem(gloss: string): string | null {
  return charCount(clean(gloss)) > MAX_GLOSS ? `Gloss must be at most ${String(MAX_GLOSS)} characters.` : null
}

/** Why tags can't be saved, or `null`: at most 20, each 1 to 40 characters, no duplicates. */
export function tagsProblem(tags: readonly string[]): string | null {
  if (tags.length > MAX_TAGS) return `Use at most ${String(MAX_TAGS)} tags.`
  const long = tags.find((tag) => charCount(tag) > MAX_TAG_LENGTH)
  if (long !== undefined) return `Each tag must be at most ${String(MAX_TAG_LENGTH)} characters ("${truncate(long, 12)}…" is too long).`
  const repeated = tags.map(clean).find((tag, i, all) => all.indexOf(tag) !== i)
  if (repeated !== undefined) return `Tags must not repeat ("${repeated}").`
  return null
}
