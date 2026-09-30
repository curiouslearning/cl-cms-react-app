import type { LanguageWithCounts } from '@/shared/api'

export interface LanguageFormValues {
  readonly code: string
  readonly displayName: string
  readonly displayNameNative: string
  readonly description: string
}

export function normalizeCode(code: string): string {
  return code.trim().toLowerCase()
}

/** The first validation problem, in the order the old page checked them, or `null`. */
export function validateLanguage(values: LanguageFormValues, isNew: boolean): string | null {
  if (!values.displayName.trim()) return 'Display name is required'
  if (isNew && !normalizeCode(values.code)) return 'Lang code is required'
  return null
}

export function totalGames(language: Pick<LanguageWithCounts, 'gamesInProduction' | 'gamesInDevelopment'>): number {
  return language.gamesInProduction + language.gamesInDevelopment
}

/** Why a language can't be deleted, or `null` when it can. */
export function deleteBlockReason(language: LanguageWithCounts): string | null {
  const total = totalGames(language)
  if (total === 0) return null
  return `Cannot delete: this language has ${total} game${total === 1 ? '' : 's'} (${language.gamesInProduction} production, ${language.gamesInDevelopment} development). Remove its content first.`
}
