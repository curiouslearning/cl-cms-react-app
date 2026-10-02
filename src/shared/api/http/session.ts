import type { SessionApi } from '../CmsApi'
import { SessionExpiredError } from '../errors'
import type { Role, SessionInfo, SignInMethod } from '../types'
import { sessionAnswer, type Provider } from './dto'
import type { Transport } from './transport'

/**
 * Session operations (contract: `GET /api/me`, `POST /api/session`, `DELETE /api/session`). `signIn` is a getter: it
 * follows the provider reported by the last session answer, which the guards always fetch before the sign-in screen
 * renders (research §R5).
 */
export function httpSession(transport: Transport, baseUrl: string): SessionApi {
  let provider: Provider | null = null

  const getSession = async (): Promise<SessionInfo> => {
    try {
      const answer = await transport.request('GET', '/api/me', sessionAnswer)
      provider = answer.provider
      return answer.info
    } catch (error) {
      // The contract says /api/me never answers 401; if it does, nobody is signed in (not an expired session).
      if (error instanceof SessionExpiredError) return { configured: provider === 'google', user: null }
      throw error
    }
  }

  const signInAs = async (role: Role): Promise<SessionInfo> => {
    const answer = await transport.request('POST', '/api/session', sessionAnswer, { body: { role } })
    provider = answer.provider
    return answer.info
  }

  return {
    getSession,
    signOut: () => transport.send('DELETE', '/api/session'),
    get signIn(): SignInMethod {
      if (provider === 'mock') return { kind: 'mock', signInAs }
      // No Google sign-in endpoint in contract v0.2.0 yet (F-LATER-1): a placeholder (http-mapping.md, mismatch 1).
      return { kind: 'redirect', url: `${baseUrl}/api/session/google` }
    },
  }
}
