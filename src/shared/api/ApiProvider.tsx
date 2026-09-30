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
    return {
      api: withSessionGuard(api, () => listeners.forEach((listener) => listener())),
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
