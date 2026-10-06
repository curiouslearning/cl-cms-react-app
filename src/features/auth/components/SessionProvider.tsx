import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { ApiError, SessionExpiredError, useApi, useNewSession, useSessionExpired, type SessionInfo } from '@/shared/api'

import { outageOf } from '../model/outage'
import { normalizeRole } from '../model/permissions'
import { readSessionInfo } from '../model/sessionInfo'
import { SessionContext, type SessionContextValue, type SessionState } from './session-context'

/** Signed out with nothing to remember: the first visit, or an unknown earlier session. */
function signedOut(configured: boolean): SessionState {
  return { status: 'signed-out', configured, expired: false, endedOnPurpose: false, expiredUser: null }
}

function toState(info: SessionInfo): SessionState {
  return info.user
    ? { status: 'signed-in', configured: info.configured, user: { ...info.user, role: normalizeRole(info.user.role) } }
    : signedOut(info.configured)
}

/**
 * Only a definite answer means "signed out": a session without a user, or the server saying the session ended (401).
 * Anything else (no answer, a server error, an unexpected failure) leaves the session unknown (FR-001).
 */
function failureState(error: unknown): SessionState {
  if (error instanceof SessionExpiredError) return signedOut(true)
  const { reason, detail } = outageOf(error)
  return { status: 'unavailable', reason, message: detail, retrying: false }
}

/** Whether sign-in is configured, as last reported; assumed configured when the server hasn't said. */
function configuredOf(state: SessionState): boolean {
  return state.status === 'signed-in' || state.status === 'signed-out' ? state.configured : true
}

export function SessionProvider({ children }: { readonly children: ReactNode }) {
  const api = useApi()
  const newSession = useNewSession()
  const [state, setState] = useState<SessionState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const retrying = useRef(false)

  useEffect(() => {
    let active = true
    const check = async (): Promise<SessionState> => {
      try {
        // Implementations are typed, but the answer comes from a server: check it rather than trust it.
        const info: unknown = await api.session.getSession()
        const valid = readSessionInfo(info)
        if (!valid) throw new ApiError('The CMS server sent an unexpected answer to the session check.')
        return toState(valid)
      } catch (error) {
        return failureState(error)
      }
    }
    void check().then((next) => {
      if (!active) return
      retrying.current = false
      setState(next)
    })
    return () => {
      active = false
    }
  }, [api, attempt])

  useSessionExpired(() => {
    setState((current) =>
      // A page's requests often fail together: only the first 401 ends the session. Later ones must not overwrite
      // whose session it was, nor turn a deliberate sign-out into an expiry (spec 005, T007).
      current.status === 'signed-out'
        ? current
        : {
            status: 'signed-out',
            configured: configuredOf(current),
            expired: true,
            endedOnPurpose: false,
            expiredUser: current.status === 'signed-in' ? current.user.email : null,
          },
    )
  })

  // A new session starts: 401s from requests made before it (the previous person's) no longer end it (T012).
  const accept = useCallback(
    (info: SessionInfo) => {
      newSession()
      setState(toState(info))
    },
    [newSession],
  )

  const signOut = useCallback(async () => {
    await api.session.signOut()
    newSession()
    setState((current) => ({
      status: 'signed-out',
      configured: configuredOf(current),
      expired: false,
      endedOnPurpose: true,
      expiredUser: null,
    }))
  }, [api, newSession])

  const retry = useCallback(() => {
    if (retrying.current) return
    retrying.current = true
    setState((current) => (current.status === 'unavailable' ? { ...current, retrying: true } : current))
    setAttempt((n) => n + 1)
  }, [])

  const value = useMemo<SessionContextValue>(
    () => ({ state, accept, signOut, retry }),
    [state, accept, signOut, retry],
  )
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
