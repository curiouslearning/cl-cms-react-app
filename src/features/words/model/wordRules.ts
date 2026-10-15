/** The address of a word's page. */
export const wordPath = (id: string) => `/words/${encodeURIComponent(id)}`

/** Why a word text can't be saved, or `null` when it can. */
export function wordTextProblem(text: string): string | null {
  return text.trim() ? null : 'Text is required.'
}
