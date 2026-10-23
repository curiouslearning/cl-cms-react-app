import type { GoogleSignIn } from '@/shared/api/googleSignIn'

/** Google sign-in standing in for Firebase's in HTTP-level tests (spec 010): returns a fixed ID token. */
export const testGoogleSignIn: GoogleSignIn = {
  signIn: () => Promise.resolve({ idToken: 'test-google-id-token', email: 'editor@curiouslearning.org' }),
  signOut: () => Promise.resolve(),
}
