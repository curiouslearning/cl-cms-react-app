/** The address of a word's page. */
export const wordPath = (id: string) => `/words/${encodeURIComponent(id)}`

/** Why a word text can't be saved, or `null` when it can. */
export function wordTextProblem(text: string): string | null {
  return text.trim() ? null : 'Text is required.'
}

export const MAX_GLOSS = 500
export const MAX_TAGS = 20
export const MAX_TAG_LENGTH = 40

/** The tags typed as a comma-separated list: trimmed, empty entries dropped. */
export function parseTags(text: string): string[] {
  return text
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== '')
}

/** A list of tags as the form shows it ("animal, pets"). */
export const tagsText = (tags: readonly string[]): string => tags.join(', ')

/** Why a gloss can't be saved, or `null` when it can (at most 500 characters). */
export function glossProblem(gloss: string): string | null {
  return gloss.trim().length > MAX_GLOSS ? `Gloss must be at most ${String(MAX_GLOSS)} characters.` : null
}

/** Why tags can't be saved, or `null`: at most 20, each 1 to 40 characters, no duplicates. */
export function tagsProblem(tags: readonly string[]): string | null {
  if (tags.length > MAX_TAGS) return `Use at most ${String(MAX_TAGS)} tags.`
  const long = tags.find((tag) => tag.length > MAX_TAG_LENGTH)
  if (long !== undefined) return `Each tag must be at most ${String(MAX_TAG_LENGTH)} characters ("${long.slice(0, 12)}…" is too long).`
  const repeated = tags.find((tag, i) => tags.indexOf(tag) !== i)
  if (repeated !== undefined) return `Tags must not repeat ("${repeated}").`
  return null
}
