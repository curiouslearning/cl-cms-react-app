import type { LanguageDirection, LanguageScript, LanguageWithCounts, SeedResult } from '@/shared/api'

export interface LanguageFormValues {
  readonly code: string
  readonly displayName: string
  readonly displayNameNative: string
  readonly description: string
  readonly script: LanguageScript
  readonly direction: LanguageDirection
}

/** Choices of the Direction select; the values are the API's, the labels what people read. */
export const DIRECTION_OPTIONS: readonly { readonly value: LanguageDirection; readonly label: string }[] = [
  { value: 'ltr', label: 'LTR' },
  { value: 'rtl', label: 'RTL' },
]

export const DEFAULT_SCRIPT: LanguageScript = 'Latin'
export const DEFAULT_DIRECTION: LanguageDirection = 'ltr'

const count = (n: number, noun: string) => `${String(n)} ${noun}${n === 1 ? '' : 's'}`

/** What seeding from the English template created, for the toast. */
export function seedSummary(result: SeedResult): string {
  return `Seeded ${count(result.words, 'word')} and ${count(result.sentences, 'sentence')} from the English template`
}

export function normalizeCode(code: string): string {
  return code.trim().toLowerCase()
}

/** The first validation problem, in the order the old page checked them, or `null`. */
export function validateLanguage(values: LanguageFormValues, isNew: boolean): string | null {
  if (!values.displayName.trim()) return 'Display name is required'
  if (isNew && !normalizeCode(values.code)) return 'Language code is required'
  return null
}

export function totalGames(language: Pick<LanguageWithCounts, 'gamesInProduction' | 'gamesInDevelopment'>): number {
  return language.gamesInProduction + language.gamesInDevelopment
}

/** Why a language can't be deleted, or `null` when its games don't stop it: the page knows no other count, and the API refuses the rest. */
export function deleteBlockReason(language: LanguageWithCounts): string | null {
  const total = totalGames(language)
  if (total === 0) return null
  return `Cannot delete: this language has ${total} game${total === 1 ? '' : 's'}. Remove its content first; once it has library snapshots (a Publish takes one), it can only be retired.`
}
