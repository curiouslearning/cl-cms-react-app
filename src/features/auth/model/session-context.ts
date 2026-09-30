import { createContext, useContext } from 'react'

import type { SessionInfo, SessionUser } from '@/shared/api'

export type SessionState =
  | { readonly status: 'loading' }
  | { readonly status: 'signed-out'; readonly configured: boolean; readonly expired: boolean }
  | { readonly status: 'signed-in'; readonly configured: boolean; readonly user: SessionUser }

export interface SessionContextValue {
  readonly state: SessionState
  /** Applies a session returned by a sign-in call. */
  readonly accept: (info: SessionInfo) => void
  readonly signOut: () => Promise<void>
}

export const SessionContext = createContext<SessionContextValue | null>(null)

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used inside <SessionProvider>')
  return value
}

/** The signed-in user. Only call it below `RequireSession`. */
export function useCurrentUser(): SessionUser {
  const { state } = useSession()
  if (state.status !== 'signed-in') throw new Error('useCurrentUser needs a signed-in session')
  return state.user
}
