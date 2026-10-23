import { ApiError, NetworkError, SessionExpiredError, SignInError } from './errors'
import { signInWithGoogle, type GoogleSignIn } from './googleSignIn'
import type { FirebaseWebConfig, SessionInfo } from './types'

const config: FirebaseWebConfig = { apiKey: 'key', authDomain: 'cms.firebaseapp.com', projectId: 'cms', tenantId: null }
const TOKEN = 'eyJ.secret-id-token.sig'
const session: SessionInfo = {
  configured: true,
  user: { email: 'ed@curiouslearning.org', name: 'Ed', picture: null, role: 'user' },
}

function fakeGoogle(result: Promise<{ idToken: string; email: string | null }> = Promise.resolve({ idToken: TOKEN, email: 'ed@curiouslearning.org' })) {
  const google = { signIn: jest.fn<ReturnType<GoogleSignIn['signIn']>, [FirebaseWebConfig]>(() => result), signOut: jest.fn(() => Promise.resolve()) }
  return google
}

async function failureOf(promise: Promise<unknown>): Promise<SignInError> {
  try {
    await promise
  } catch (error) {
    if (error instanceof SignInError) return error
    throw error
  }
  throw new Error('expected the sign-in to fail')
}

describe('signInWithGoogle (spec 010, FR-003, FR-004, FR-005)', () => {
  it('hands the Google ID token to the server and returns its session', async () => {
    const google = fakeGoogle()
    const exchange = jest.fn((_token: string) => Promise.resolve(session))
    await expect(signInWithGoogle(google, config, exchange)).resolves.toBe(session)
    expect(google.signIn).toHaveBeenCalledWith(config)
    expect(exchange).toHaveBeenCalledWith(TOKEN)
    expect(google.signOut).not.toHaveBeenCalled()
  })

  it('reports a refused token (401) as rejected, not as an expired session', async () => {
    const error = await failureOf(signInWithGoogle(fakeGoogle(), config, () => Promise.reject(new SessionExpiredError())))
    expect(error.reason).toBe('rejected')
    expect(error).not.toBeInstanceOf(SessionExpiredError)
    expect(error.status).toBe(401)
  })

  it('reports an account off the allowlist (403) as not allowed, with its email', async () => {
    const error = await failureOf(signInWithGoogle(fakeGoogle(), config, () => Promise.reject(new ApiError('Not on the allowlist', 403))))
    expect(error).toMatchObject({ reason: 'not-allowed', email: 'ed@curiouslearning.org', status: 403 })
  })

  it('reports a server that cannot be reached as a network failure', async () => {
    const error = await failureOf(signInWithGoogle(fakeGoogle(), config, () => Promise.reject(new NetworkError())))
    expect(error.reason).toBe('network')
  })

  it('reports a server that cannot check Google sign-ins right now (503) as unavailable (research R12)', async () => {
    const error = await failureOf(
      signInWithGoogle(fakeGoogle(), config, () => Promise.reject(new ApiError('Sign-in is temporarily unavailable', 503))),
    )
    expect(error).toMatchObject({ reason: 'unavailable', status: 503 })
  })

  it("reports any other server answer as failed, with the server's message", async () => {
    const error = await failureOf(
      signInWithGoogle(fakeGoogle(), config, () => Promise.reject(new ApiError('Too many requests. Try again in 30 s.', 429))),
    )
    expect(error).toMatchObject({ reason: 'failed', message: 'Too many requests. Try again in 30 s.', status: 429 })
  })

  it.each([
    ['401', new SessionExpiredError()],
    ['403', new ApiError('Forbidden', 403)],
    ['a network failure', new NetworkError()],
    ['another error', new Error('Boom')],
  ])('ends the Google sign-in after %s, so the next try starts clean', async (_name, failure) => {
    const google = fakeGoogle()
    await expect(signInWithGoogle(google, config, () => Promise.reject(failure))).rejects.toBeInstanceOf(SignInError)
    expect(google.signOut).toHaveBeenCalledTimes(1)
  })

  it('passes a failure of the Google window on without asking the server', async () => {
    const cancelled = new SignInError('cancelled', 'Sign-in was cancelled.')
    const google = fakeGoogle(Promise.reject(cancelled))
    const exchange = jest.fn(() => Promise.resolve(session))
    await expect(signInWithGoogle(google, config, exchange)).rejects.toBe(cancelled)
    expect(exchange).not.toHaveBeenCalled()
  })

  it('wraps an unexpected adapter failure as failed', async () => {
    const error = await failureOf(signInWithGoogle(fakeGoogle(Promise.reject(new Error('odd'))), config, () => Promise.resolve(session)))
    expect(error).toMatchObject({ reason: 'failed', message: 'Google sign-in failed: odd' })
  })

  it('never puts the ID token in an error message (FR-008)', async () => {
    const error = await failureOf(signInWithGoogle(fakeGoogle(), config, (token) => Promise.reject(new Error(`bad ${token}`))))
    expect(error.message).not.toContain(TOKEN)
    expect(String(error.cause ?? '')).not.toContain(TOKEN)
  })
})
