import { useCallback, useEffect, useState, type ReactNode } from 'react'

import { useApi, type Language } from '@/shared/api'
import { forgetLanguageNames } from '@/shared/hooks/useLanguageNames'
import { loadPickableLanguages } from '@/shared/hooks/usePickableLanguages'

import { browserLanguageStore, pickLanguage, type LanguageStore } from '../model/currentLanguage'
import { CurrentLanguageContext, RefreshLanguagesContext, type CurrentLanguage } from './current-language-context'

export interface CurrentLanguageProviderProps {
  readonly children: ReactNode
  /** Where the choice is remembered; the browser's `localStorage` unless a test passes another. */
  readonly store?: LanguageStore
}

/**
 * Holds the language the signed-in app works in (spec 007, research R1, R2). The language list is fetched once, again
 * after a language changes in the CMS (`useRefreshLanguages`), on retry, and when the person comes back to the browser
 * tab, so a change made elsewhere still shows up (spec 077, US5: no longer on every navigation). A refresh keeps the
 * current list on screen meanwhile, and a failed refresh keeps the last list; only a first load that fails is an
 * error.
 */
export function CurrentLanguageProvider({ children, store = browserLanguageStore }: CurrentLanguageProviderProps) {
  const api = useApi()
  const [languages, setLanguages] = useState<readonly Language[] | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [attempt, setAttempt] = useState(0)
  const [remembered, setRemembered] = useState(() => store.load())
  // Languages changed elsewhere (T036): fetch again, keeping the current list on screen meanwhile.
  const refresh = useCallback(() => {
    forgetLanguageNames(api)
    setAttempt((a) => a + 1)
  }, [api])

  // Coming back to the tab fetches the list again (spec 077, US5).
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  // `attempt` is the trigger: each refresh and each retry fetches the list again.
  useEffect(() => {
    let active = true
    // Only pickable languages (retired ones are hidden), so `pickLanguage` falls back to a usable one (spec 017, FR-012).
    loadPickableLanguages(api).then(
      (list) => {
        if (!active) return
        setLanguages(list)
        setError(null)
      },
      (failure: unknown) => {
        if (active) setError(failure)
      },
    )
    return () => {
      active = false
    }
  }, [api, attempt])

  let value: CurrentLanguage
  if (languages) {
    const code = pickLanguage(languages, remembered)
    value = {
      status: 'ready',
      languages,
      code,
      language: languages.find((l) => l.code === code) ?? null,
      choose: (next) => {
        setRemembered(next)
        store.save(next)
      },
    }
  } else if (error !== null) {
    value = {
      status: 'error',
      error,
      retry: () => {
        setError(null)
        setAttempt((a) => a + 1)
      },
    }
  } else {
    value = { status: 'loading' }
  }
  return (
    <RefreshLanguagesContext.Provider value={refresh}>
      <CurrentLanguageContext.Provider value={value}>{children}</CurrentLanguageContext.Provider>
    </RefreshLanguagesContext.Provider>
  )
}
