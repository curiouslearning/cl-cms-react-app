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
    [true, true],
    [false, undefined],
    ['yes', undefined],
    [undefined, undefined],
  ])('keeps that an admin may add reviewers only when the answer says so: %s (Git Issue 61)', (canAddReviewers, kept) => {
    expect(readSessionInfo({ configured: false, user: { email: 'a@b.org', role: 'admin', canAddReviewers } })?.user?.canAddReviewers).toBe(kept)
  })

  it.each([
    [true, true],
    [false, undefined],
    ['yes', undefined],
    [undefined, undefined],
  ])('keeps that a person may use review assignments only when the answer says so: %s (Git Issue 62)', (canUseReviewAssignments, kept) => {
    expect(readSessionInfo({ configured: false, user: { email: 'a@b.org', role: 'contributor', canUseReviewAssignments } })?.user?.canUseReviewAssignments).toBe(kept)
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
