import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { useApi, useSessionExpired, type SessionInfo } from '@/shared/api'

import { normalizeRole } from '../model/permissions'
import { SessionContext, type SessionContextValue, type SessionState } from '../model/session-context'

function toState(info: SessionInfo, expired = false): SessionState {
  return info.user
    ? { status: 'signed-in', configured: info.configured, user: { ...info.user, role: normalizeRole(info.user.role) } }
    : { status: 'signed-out', configured: info.configured, expired }
}

export function SessionProvider({ children }: { readonly children: ReactNode }) {
  const api = useApi()
  const [state, setState] = useState<SessionState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    api.session.getSession().then(
      (info) => active && setState(toState(info)),
      () => active && setState({ status: 'signed-out', configured: true, expired: false }),
    )
    return () => {
      active = false
    }
  }, [api])

  useSessionExpired(() => {
    setState((current) => ({
      status: 'signed-out',
      configured: current.status === 'loading' ? true : current.configured,
      expired: true,
    }))
  })

  const accept = useCallback((info: SessionInfo) => setState(toState(info)), [])

  const signOut = useCallback(async () => {
    await api.session.signOut()
    setState((current) => ({
      status: 'signed-out',
      configured: current.status === 'loading' ? true : current.configured,
      expired: false,
    }))
  }, [api])

  const value = useMemo<SessionContextValue>(() => ({ state, accept, signOut }), [state, accept, signOut])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
