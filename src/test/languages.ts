import type { Language, LanguageWithCounts } from '@/shared/api'

/** A language as the API returns it (active, Latin, left to right, no content), for specs. */
export function aLanguage(code: string, overrides: Partial<Language> = {}): Language {
  return {
    code,
    displayName: code,
    displayNameNative: code,
    description: '',
    status: 'active',
    allowedTransitions: ['draft', 'retired'],
    script: 'Latin',
    direction: 'ltr',
    counts: { graphemes: 0, phonemes: 0, words: 0, sentences: 0 },
    ...overrides,
  }
}

export function aLanguageWithCounts(code: string, games: { production?: number; development?: number } = {}): LanguageWithCounts {
  return { ...aLanguage(code), gamesInProduction: games.production ?? 0, gamesInDevelopment: games.development ?? 0 }
}
