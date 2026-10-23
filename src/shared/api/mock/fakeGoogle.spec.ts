import { SignInError } from '../errors'
import { createFakeGoogle, MOCK_FIREBASE_CONFIG, MOCK_GOOGLE_TOKEN_PREFIX } from './fakeGoogle'

describe('fake Google sign-in (spec 010, FR-010)', () => {
  it('signs in as the default email unless told otherwise', async () => {
    const google = createFakeGoogle(() => 'admin@curiouslearning.org')
    await expect(google.signIn(MOCK_FIREBASE_CONFIG)).resolves.toEqual({
      idToken: `${MOCK_GOOGLE_TOKEN_PREFIX}admin@curiouslearning.org`,
      email: 'admin@curiouslearning.org',
    })
    expect(google.signedIn).toBe(true)
  })

  it('signs in once as a queued email, then as the default again', async () => {
    const google = createFakeGoogle(() => 'admin@curiouslearning.org')
    google.queue({ email: 'stranger@example.org' })
    await expect(google.signIn(MOCK_FIREBASE_CONFIG)).resolves.toMatchObject({ email: 'stranger@example.org' })
    await expect(google.signIn(MOCK_FIREBASE_CONFIG)).resolves.toMatchObject({ email: 'admin@curiouslearning.org' })
  })

  it.each(['cancelled', 'popup-blocked', 'network'] as const)('fails like Google’s window: %s', async (failure) => {
    const google = createFakeGoogle(() => 'admin@curiouslearning.org')
    google.queue({ failure })
    const error: unknown = await google.signIn(MOCK_FIREBASE_CONFIG).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(SignInError)
    expect(error).toMatchObject({ reason: failure })
    expect(google.signedIn).toBe(false)
  })

  it('signs out', async () => {
    const google = createFakeGoogle(() => 'admin@curiouslearning.org')
    await google.signIn(MOCK_FIREBASE_CONFIG)
    await google.signOut()
    expect(google.signedIn).toBe(false)
  })
})
