import type { Language } from '@/shared/api'

/** The language the CMS starts with: English, coded as the Languages section codes it. */
export const DEFAULT_LANGUAGE = 'en'

export const LANGUAGE_KEY = 'cms.language'

/**
 * The language to work in (spec 007, US1): the remembered one while it still exists, else English, else the first
 * language; `null` only when there are no languages.
 */
export function pickLanguage(languages: readonly Language[], remembered: string | null): string | null {
  const has = (code: string | null) => code !== null && languages.some((l) => l.code === code)
  if (has(remembered)) return remembered
  if (has(DEFAULT_LANGUAGE)) return DEFAULT_LANGUAGE
  return languages[0]?.code ?? null
}

export interface LanguageStore {
  load(): string | null
  save(code: string): void
}

/**
 * The choice, remembered per browser (research R2). Storage can be unavailable (private windows, blocked site data),
 * so every access is guarded: without it the choice just isn't remembered.
 */
export const browserLanguageStore: LanguageStore = {
  load() {
    try {
      return window.localStorage.getItem(LANGUAGE_KEY)
    } catch {
      return null
    }
  },
  save(code) {
    try {
      window.localStorage.setItem(LANGUAGE_KEY, code)
    } catch {
      // Not remembering only means picking the language again next time.
    }
  },
}
