import { readSessionInfo } from './sessionInfo'

describe('readSessionInfo (FR-001)', () => {
  it('accepts a signed-out answer', () => {
    expect(readSessionInfo({ configured: true, user: null })).toEqual({ configured: true, user: null })
  })

  it('accepts a signed-in answer, normalizing the role and optional fields', () => {
    expect(readSessionInfo({ configured: false, user: { email: 'a@b.org', role: 'superuser' } })).toEqual({
      configured: false,
      user: { email: 'a@b.org', name: null, picture: null, role: 'contributor' },
    })
  })

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['an empty object', {}],
    ['a string', 'ok'],
    ['a missing user', { configured: true }],
    ['a user without an email', { configured: true, user: { role: 'admin' } }],
    ['configured that is not a boolean', { configured: 'yes', user: null }],
  ])('rejects %s', (_, value) => {
    expect(readSessionInfo(value)).toBeNull()
  })
})
