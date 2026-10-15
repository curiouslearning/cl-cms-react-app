import { useMemo, type ReactNode } from 'react'

import { ApiContext, type ApiContextValue } from './apiContext'
import type { CmsApi } from './CmsApi'
import { withSessionGuard } from './sessionGuard'

interface ApiProviderProps {
  readonly api: CmsApi
  readonly children: ReactNode
}

export function ApiProvider({ api, children }: ApiProviderProps) {
  const value = useMemo<ApiContextValue>(() => {
    const listeners = new Set<() => void>()
    const session = { generation: 0 }
    return {
      // A 401 only counts for the session its request was made in (spec 005, T012).
      api: withSessionGuard(
        api,
        { current: () => session.generation },
        (madeIn) => {
          if (madeIn === session.generation) listeners.forEach((listener) => listener())
        },
      ),
      newSession: () => {
        session.generation += 1
      },
      onSessionExpired: (listener) => {
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      },
    }
  }, [api])
  return <ApiContext.Provider value={value}>{children}</ApiContext.Provider>
}
