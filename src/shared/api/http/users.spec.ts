import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { createTransport } from './transport'
import { httpUsers } from './users'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, users: httpUsers(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

const email = 'contributor@curiouslearning.org'
const encoded = encodeURIComponent(email)

describe('HTTP users (US2)', () => {
  it('lists every user, active and deactivated, each with its stable id and status, from GET /api/users?status=all (Git Issue 117)', async () => {
    const { fake, users } = setup({ 'GET /api/users': { json: [fx.userJson, fx.deactivatedUserJson] } })
    await expect(users.list()).resolves.toEqual([
      {
        id: fx.userJson.id,
        email,
        role: 'contributor',
        note: null,
        addedBy: 'admin@curiouslearning.org',
        createdAt: fx.T,
        status: 'active',
        deactivatedAt: null,
        reviewLanguages: [],
      },
      expect.objectContaining({ email: fx.deactivatedUserJson.email, status: 'deactivated', deactivatedAt: fx.T }),
    ])
    expect(fake.only().url).toBe('/api/users?status=all')
  })

  it('adds a user with POST /api/users {email, note, role}', async () => {
    const { fake, users } = setup({ 'POST /api/users': { status: 201, json: fx.userJson } })
    await users.add({ email: 'new@curiouslearning.org', note: '', role: 'user' })
    expect(fake.only()).toMatchObject({
      method: 'POST',
      path: '/api/users',
      body: { email: 'new@curiouslearning.org', note: '', role: 'user' },
    })
  })

  it('sends a reviewer\'s languages on add and update (Git Issue 61)', async () => {
    const json = { ...fx.userJson, role: 'asset-reviewer', reviewLanguages: ['sw'] }
    const { fake, users } = setup({ 'POST /api/users': { status: 201, json }, [`PATCH /api/users/${encoded}`]: { json } })
    await users.add({ email, note: '', role: 'asset-reviewer', reviewLanguages: ['sw'] })
    await expect(users.update(email, { reviewLanguages: ['sw'] })).resolves.toMatchObject({ role: 'asset-reviewer', reviewLanguages: ['sw'] })
    expect(fake.calls.map((c) => c.body)).toEqual([{ email, note: '', role: 'asset-reviewer', reviewLanguages: ['sw'] }, { reviewLanguages: ['sw'] }])
  })

  it('passes a duplicate on with its message', async () => {
    const { users } = setup({ 'POST /api/users': { status: 409, json: fx.errorJson('CONFLICT', 'Already on the allowlist') } })
    await expect(users.add({ email, note: '', role: 'user' })).rejects.toEqual(new ApiError('Already on the allowlist', 409))
  })

  it('changes only what the patch names, with PATCH /api/users/{email}', async () => {
    const { fake, users } = setup({ [`PATCH /api/users/${encoded}`]: { json: { ...fx.userJson, role: 'user' } } })
    await expect(users.update(email, { role: 'user' })).resolves.toMatchObject({ role: 'user' })
    await users.update(email, { role: 'user', expectedRole: 'contributor' })
    await users.update(email, { reviewLanguages: ['sw'], expectedReviewLanguages: [] })
    expect(fake.calls.map((c) => c.body)).toEqual([
      { role: 'user' },
      { role: 'user', expectedRole: 'contributor' },
      { reviewLanguages: ['sw'], expectedReviewLanguages: [] },
    ])
    expect(fake.calls[0]?.url).toBe(`/api/users/${encoded}`)
  })

  it('sends an empty PATCH for an empty patch', async () => {
    const { fake, users } = setup({ [`PATCH /api/users/${encoded}`]: { json: fx.userJson } })
    await users.update(email, {})
    expect(fake.only().body).toEqual({})
  })

  it('removes a user with DELETE /api/users/{email}', async () => {
    const { fake, users } = setup({ [`DELETE /api/users/${encoded}`]: { status: 204 } })
    await users.remove(email)
    expect(fake.only()).toMatchObject({ method: 'DELETE', url: `/api/users/${encoded}` })
  })
})
