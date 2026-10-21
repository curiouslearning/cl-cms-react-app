import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError, SignInError } from '../errors'
import type { GoogleSignIn } from '../googleSignIn'
import type { FirebaseWebConfig } from '../types'
import { httpSession } from './session'
import { createTransport } from './transport'

const ID_TOKEN = 'google-id-token'

/** A Google sign-in standing in for Firebase's (its own spec covers the SDK). */
function fakeGoogle(): GoogleSignIn & { readonly signIn: jest.Mock<Promise<{ idToken: string; email: string }>, [FirebaseWebConfig]>; readonly signOut: jest.Mock<Promise<void>, []> } {
  return {
    signIn: jest.fn((_config: FirebaseWebConfig) => Promise.resolve({ idToken: ID_TOKEN, email: 'ed@curiouslearning.org' })),
    signOut: jest.fn(() => Promise.resolve()),
  }
}

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  const google = fakeGoogle()
  const session = httpSession(createTransport({ baseUrl: 'https://api.test', fetch: fake.fetch }), google)
  return { fake, session, google }
}

async function googleSignIn(session: ReturnType<typeof setup>['session']) {
  await session.getSession()
  const method = session.signIn
  if (method.kind !== 'google') throw new Error('expected Google sign-in')
  return method.signIn()
}

describe('HTTP session (US1, FR-007)', () => {
  it('reads the session from GET /api/me', async () => {
    const { fake, session } = setup({ 'GET /api/me': { json: fx.signedInJson } })
    await expect(session.getSession()).resolves.toEqual({
      configured: false,
      user: { email: 'editor@curiouslearning.org', name: 'Ed Itor', picture: null, role: 'user' },
    })
    expect(fake.only()).toMatchObject({ method: 'GET', path: '/api/me', credentials: 'include' })
  })

  it('reports configured when the server uses Firebase sign-in', async () => {
    const { session } = setup({ 'GET /api/me': { json: fx.firebaseSignedOutJson } })
    await expect(session.getSession()).resolves.toEqual({ configured: true, user: null })
  })

  it('rejects a firebase answer without its settings as unexpected (FR-011)', async () => {
    const { session } = setup({ 'GET /api/me': { json: { ...fx.firebaseSignedOutJson, firebase: null } } })
    await expect(session.getSession()).rejects.toThrow('unexpected answer')
  })

  it('treats an unexpected 401 from /api/me as signed out, not as an expired session', async () => {
    const { session } = setup({ 'GET /api/me': { status: 401, json: fx.errorJson('UNAUTHENTICATED', 'No session') } })
    await expect(session.getSession()).resolves.toEqual({ configured: false, user: null })
  })

  it('passes other failures of the session check on', async () => {
    const { session } = setup({ 'GET /api/me': { status: 503, json: fx.errorJson('INTERNAL_ERROR', 'Starting up') } })
    await expect(session.getSession()).rejects.toEqual(new ApiError('Starting up', 503))
  })

  it('offers the role picker once the server reports mock sign-in, signing in with POST /api/session', async () => {
    const { fake, session } = setup({
      'GET /api/me': { json: fx.signedOutJson },
      'POST /api/session': { status: 201, json: fx.signedInJson },
    })
    await session.getSession()
    const method = session.signIn
    if (method.kind !== 'mock') throw new Error('expected the role picker')
    await expect(method.signInAs('user')).resolves.toMatchObject({ user: { role: 'user' } })
    expect(fake.calls[1]).toMatchObject({ method: 'POST', path: '/api/session', body: { role: 'user' } })
  })

  it('shows the server message when mock sign-in is refused', async () => {
    const { session } = setup({
      'GET /api/me': { json: fx.signedOutJson },
      'POST /api/session': { status: 403, json: fx.errorJson('FORBIDDEN', 'No allowlisted user has role admin') },
    })
    await session.getSession()
    const method = session.signIn
    if (method.kind !== 'mock') throw new Error('expected the role picker')
    await expect(method.signInAs('admin')).rejects.toEqual(new ApiError('No allowlisted user has role admin', 403))
  })

  it('offers the role picker until the server has answered', () => {
    expect(setup({}).session.signIn.kind).toBe('mock')
  })

  describe('Google sign-in for a Firebase server (spec 010)', () => {
    it('offers Google sign-in once the server reports the Firebase provider (US1 scenario 1)', async () => {
      const { session } = setup({ 'GET /api/me': { json: fx.firebaseSignedOutJson } })
      await session.getSession()
      expect(session.signIn.kind).toBe('google')
    })

    it('signs in to Google with the reported settings and posts the ID token; the answer is the session (US1 scenarios 2–3)', async () => {
      const { fake, session, google } = setup({
        'GET /api/me': { json: { ...fx.firebaseSignedOutJson, firebase: { ...fx.firebaseConfigJson, tenantId: 'cms-x1' } } },
        'POST /api/session': { status: 200, json: fx.firebaseSignedInJson },
      })
      await expect(googleSignIn(session)).resolves.toEqual({
        configured: true,
        user: { email: 'editor@curiouslearning.org', name: 'Ed Itor', picture: null, role: 'user' },
      })
      expect(google.signIn).toHaveBeenCalledWith({ ...fx.firebaseConfigJson, tenantId: 'cms-x1' })
      expect(fake.calls[1]).toMatchObject({ method: 'POST', path: '/api/session', body: { idToken: ID_TOKEN }, credentials: 'include' })
    })

    it.each([
      ['a refused token (401) as rejected, not an expired session', 401, 'UNAUTHENTICATED', 'rejected'],
      ['an account off the allowlist (403) as not allowed', 403, 'FORBIDDEN', 'not-allowed'],
      ['a server that cannot check sign-ins (503) as unavailable', 503, 'SERVICE_UNAVAILABLE', 'unavailable'],
      ['a malformed request (400) as failed', 400, 'BAD_REQUEST', 'failed'],
      ['a rate limit (429) as failed', 429, 'RATE_LIMITED', 'failed'],
    ])('reports %s (US2)', async (_name, status, code, reason) => {
      const { session, google } = setup({
        'GET /api/me': { json: fx.firebaseSignedOutJson },
        'POST /api/session': { status, json: fx.errorJson(code, 'Nope') },
      })
      const error: unknown = await googleSignIn(session).catch((e: unknown) => e)
      expect(error).toBeInstanceOf(SignInError)
      expect(error).toMatchObject({ reason })
      expect(google.signOut).toHaveBeenCalledTimes(1)
    })

    it('reports a success that is not signed in as an unexpected answer, and ends the Google sign-in (T017)', async () => {
      const { session, google } = setup({
        'GET /api/me': { json: fx.firebaseSignedOutJson },
        'POST /api/session': { status: 200, json: fx.firebaseSignedOutJson },
      })
      await expect(googleSignIn(session)).rejects.toMatchObject({
        reason: 'failed',
        message: 'The CMS server sent an unexpected answer (not signed in). Try again.',
      })
      expect(google.signOut).toHaveBeenCalledTimes(1)
    })

    it('signs in with the settings of the latest session answer when the server changed project (T018)', async () => {
      const shared = { ...fx.firebaseConfigJson, apiKey: 'AIza-shared', projectId: 'shared', tenantId: 'cms-x1' }
      const { session, google } = setup({
        'GET /api/me': [{ json: fx.firebaseSignedOutJson }, { json: { ...fx.firebaseSignedOutJson, firebase: shared } }],
        'POST /api/session': { status: 200, json: fx.firebaseSignedInJson },
      })
      await session.getSession()
      await googleSignIn(session)
      expect(google.signIn).toHaveBeenLastCalledWith(shared)
    })

    it('shows the email Google returned when the account is not allowed', async () => {
      const { session } = setup({
        'GET /api/me': { json: fx.firebaseSignedOutJson },
        'POST /api/session': { status: 403, json: fx.errorJson('FORBIDDEN', 'Not on the allowlist') },
      })
      await expect(googleSignIn(session)).rejects.toMatchObject({ email: 'ed@curiouslearning.org' })
    })
  })

  it('signs out with DELETE /api/session', async () => {
    const { fake, session } = setup({ 'DELETE /api/session': { status: 204 } })
    await expect(session.signOut()).resolves.toBeUndefined()
    expect(fake.only()).toMatchObject({ method: 'DELETE', path: '/api/session' })
  })

  it('ends the Google sign-in after the CMS session (spec 010, US3 scenario 1)', async () => {
    const order: string[] = []
    const { fake, session, google } = setup({ 'DELETE /api/session': { status: 204 } })
    google.signOut.mockImplementation(() => {
      order.push(`google after ${String(fake.calls.length)} request`)
      return Promise.resolve()
    })
    await session.signOut()
    expect(order).toEqual(['google after 1 request'])
  })

  it('ends the Google sign-in even when the server cannot be reached, and reports the failure (research R8)', async () => {
    const { session, google } = setup({ 'DELETE /api/session': { reject: new TypeError('Failed to fetch') } })
    await expect(session.signOut()).rejects.toThrow("Can't reach the CMS server")
    expect(google.signOut).toHaveBeenCalledTimes(1)
  })
})
