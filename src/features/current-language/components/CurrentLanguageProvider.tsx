import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'

import { useApi, type Language } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'

import { browserLanguageStore, pickLanguage, type LanguageStore } from '../model/currentLanguage'
import { CurrentLanguageContext, type CurrentLanguage } from './current-language-context'

export interface CurrentLanguageProviderProps {
  readonly children: ReactNode
  /** Where the choice is remembered; the browser's `localStorage` unless a test passes another. */
  readonly store?: LanguageStore
}

/**
 * Holds the language the signed-in app works in (spec 007, research R1, R2). The language list is fetched once and
 * again after every navigation (keeping the current list on screen meanwhile), so a language added or deleted in
 * the Languages section shows up in the picker. A failed refresh keeps the last list.
 */
export function CurrentLanguageProvider({ children, store = browserLanguageStore }: CurrentLanguageProviderProps) {
  const api = useApi()
  const result = useAsync(() => api.languages.list(), [api])
  const [remembered, setRemembered] = useState(() => store.load())
  const { pathname } = useLocation()
  const { reload } = result

  const lastList = useRef<readonly Language[] | null>(null)
  if (result.status === 'ready') lastList.current = result.data

  const firstPath = useRef(pathname)
  useEffect(() => {
    if (pathname === firstPath.current) return
    firstPath.current = pathname
    reload()
  }, [pathname, reload])

  let value: CurrentLanguage
  switch (result.status) {
    case 'loading':
      value = { status: 'loading' }
      break
    case 'error':
      value = lastList.current ? ready(lastList.current) : { status: 'error', error: result.error, retry: reload }
      break
    case 'ready':
      value = ready(result.data)
      break
    default: {
      const exhaustive: never = result
      return exhaustive
    }
  }
  return <CurrentLanguageContext.Provider value={value}>{children}</CurrentLanguageContext.Provider>

  function ready(languages: readonly Language[]): CurrentLanguage {
    const code = pickLanguage(languages, remembered)
    return {
      status: 'ready',
      languages,
      code,
      language: languages.find((l) => l.code === code) ?? null,
      choose: (next) => {
        setRemembered(next)
        store.save(next)
      },
    }
  }
}
