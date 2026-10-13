import { createContext, useContext, useEffect, useRef } from 'react'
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
