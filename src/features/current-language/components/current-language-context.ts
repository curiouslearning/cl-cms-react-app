import { createContext, useCallback, useContext, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'

import type { Language } from '@/shared/api'

/** The language the signed-in app works in (spec 007, US1). */
export type CurrentLanguage =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly error: unknown; readonly retry: () => void }
  | {
      readonly status: 'ready'
      readonly languages: readonly Language[]
      /** `null` only when there are no languages at all. */
      readonly code: string | null
      readonly language: Language | null
      readonly choose: (code: string) => void
    }

export const CurrentLanguageContext = createContext<CurrentLanguage | null>(null)

export function useCurrentLanguage(): CurrentLanguage {
  const value = useContext(CurrentLanguageContext)
  if (!value) throw new Error('useCurrentLanguage must be used inside <CurrentLanguageProvider>')
  return value
}

/** The chosen language's code, or `null` while loading, on error or without languages. */
export function useCurrentLanguageCode(): string | null {
  const current = useCurrentLanguage()
  return current.status === 'ready' ? current.code : null
}

/**
 * Opens `listPath` when the language changes while this page is open (spec 007, FR-005): a grapheme or word belongs
 * to one language, so its page makes no sense for another.
 */
export function useListOnLanguageChange(listPath: string): void {
  const code = useCurrentLanguageCode()
  const navigate = useNavigate()
  const openedWith = useRef(code)
  useEffect(() => {
    if (code === null) return
    if (openedWith.current === null) {
      openedWith.current = code
      return
    }
    if (code !== openedWith.current) void navigate(listPath)
  }, [code, listPath, navigate])
}

/**
 * A check for the end of an async action started in `code`'s language: whether the page is still open and `code` is
 * still the chosen language (spec 007, T022). A create that finishes after the person picked another language must
 * not open the created item: they are already on the new language's list.
 */
export function useStillChosen(): (code: string) => boolean {
  const chosen = useCurrentLanguageCode()
  const latest = useRef(chosen)
  const mounted = useRef(true)
  useEffect(() => {
    latest.current = chosen
  }, [chosen])
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  return useCallback((code: string) => mounted.current && latest.current === code, [])
}

/** Asks the language picker to load the languages again; a no-op outside the signed-in shell (spec 007, T036). */
export const RefreshLanguagesContext = createContext<() => void>(() => undefined)

/**
 * For code that adds, renames or deletes languages: call the returned function afterwards so the header's picker
 * shows the change at once. If the chosen language was deleted, the picker falls back to English, else the first one.
 */
export function useRefreshLanguages(): () => void {
  return useContext(RefreshLanguagesContext)
}
