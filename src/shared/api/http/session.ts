import type { SessionApi } from '../CmsApi'
import { ApiError, SessionExpiredError } from '../errors'
import { signInWithGoogle, type GoogleSignIn } from '../googleSignIn'
import type { FirebaseWebConfig, Role, SessionInfo, SignInMethod } from '../types'
import { sessionAnswer, type Provider, type SessionAnswer } from './dto'
import type { Transport } from './transport'

/**
 * Session operations (contract: `GET /api/me`, `POST /api/session`, `DELETE /api/session`; spec 010 contract for
 * Google). `signIn` is a getter: it follows the provider (and the Firebase settings) reported by the last session
 * answer, which the guards always fetch before the sign-in screen renders (research §R5).
 */
export function httpSession(transport: Transport, google: GoogleSignIn): SessionApi {
  let provider: Provider | null = null
  let firebase: FirebaseWebConfig | null = null

  const remember = (answer: SessionAnswer): SessionInfo => {
    provider = answer.provider
    firebase = answer.firebase
    return answer.info
  }

  const getSession = async (): Promise<SessionInfo> => {
    try {
      return remember(await transport.request('GET', '/api/me', sessionAnswer))
    } catch (error) {
      // The contract says /api/me never answers 401; if it does, nobody is signed in (not an expired session).
      if (error instanceof SessionExpiredError) return { configured: provider === 'firebase', user: null }
      throw error
    }
  }

  const signInAs = async (role: Role): Promise<SessionInfo> =>
    remember(await transport.request('POST', '/api/session', sessionAnswer, { body: { role } }))

  /**
   * The Google ID token for a CMS session (spec 010, FR-003); the answer is the new session. A success that isn't
   * signed in is an unexpected answer, reported as a failure rather than leaving the person on the page (T017).
   */
  const exchange = async (idToken: string): Promise<SessionInfo> => {
    const info = remember(await transport.request('POST', '/api/session', sessionAnswer, { body: { idToken } }))
    if (info.user === null) throw new ApiError('The CMS server sent an unexpected answer (not signed in). Try again.')
    return info
  }

  const byRole: SignInMethod = { kind: 'mock', signInAs }

  return {
    getSession,
    // Ends the CMS session, then the tab's Google sign-in, even when the server can't be reached (research R8), so the
    // next person picks their own account. The adapter never downloads the SDK just for this.
    async signOut() {
      try {
        await transport.send('DELETE', '/api/session')
      } finally {
        await google.signOut()
      }
    },
    get signIn(): SignInMethod {
      const config = firebase
      if (provider !== 'firebase' || config === null) return byRole
      return { kind: 'google', signIn: () => signInWithGoogle(google, config, exchange) }
    },
  }
}
