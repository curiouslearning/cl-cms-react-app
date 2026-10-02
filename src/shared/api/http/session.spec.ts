import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { httpSession } from './session'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  const session = httpSession(createTransport({ baseUrl: 'https://api.test', fetch: fake.fetch }), 'https://api.test')
  return { fake, session }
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

  it('reports configured when the server uses Google sign-in', async () => {
    const { session } = setup({ 'GET /api/me': { json: { ...fx.signedOutJson, provider: 'google' } } })
    await expect(session.getSession()).resolves.toEqual({ configured: true, user: null })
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

  it('offers the Google redirect for a Google server (placeholder address until the contract defines it)', async () => {
    const { session } = setup({ 'GET /api/me': { json: { ...fx.signedOutJson, provider: 'google' } } })
    await session.getSession()
    expect(session.signIn).toEqual({ kind: 'redirect', url: 'https://api.test/api/session/google' })
  })

  it('signs out with DELETE /api/session', async () => {
    const { fake, session } = setup({ 'DELETE /api/session': { status: 204 } })
    await expect(session.signOut()).resolves.toBeUndefined()
    expect(fake.only()).toMatchObject({ method: 'DELETE', path: '/api/session' })
  })
})
