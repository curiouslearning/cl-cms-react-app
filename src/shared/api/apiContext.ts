import { createContext, useContext, useEffect, useRef } from 'react'

import type { CmsApi } from './CmsApi'

export interface ApiContextValue {
  readonly api: CmsApi
  /** Subscribes to session expiry; returns the unsubscribe function. */
  readonly onSessionExpired: (listener: () => void) => () => void
}

export const ApiContext = createContext<ApiContextValue | null>(null)

function useApiContext(): ApiContextValue {
  const value = useContext(ApiContext)
  if (!value) throw new Error('useApi must be used inside <ApiProvider>')
  return value
}

/** The CMS data API. Pages must not know whether it is the mock or the real server. */
export function useApi(): CmsApi {
  return useApiContext().api
}

/** Calls `listener` whenever any API call reports that the session expired. */
export function useSessionExpired(listener: () => void): void {
  const { onSessionExpired } = useApiContext()
  const latest = useRef(listener)
  useEffect(() => {
    latest.current = listener
  })
  useEffect(() => onSessionExpired(() => latest.current()), [onSessionExpired])
}
