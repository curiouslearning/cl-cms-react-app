/**
 * The only module that imports the Firebase SDK (spec 010, research R1, R3). It is reached through `import()` from
 * `firebaseGoogleSignIn.ts` only, so Vite puts it, with the SDK, in a lazy chunk outside the start-up budget.
 */
import { deleteApp, initializeApp, type FirebaseApp } from '@firebase/app'
import {
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  inMemoryPersistence,
  initializeAuth,
  signInWithPopup,
  signOut,
  type Auth,
  type Persistence,
  type PopupRedirectResolver,
} from '@firebase/auth'

import type { FirebaseSdk } from './firebaseGoogleSignIn'

/** The SDK with its own types: the shape `firebaseGoogleSignIn()` loads. */
export type RealFirebaseSdk = FirebaseSdk<FirebaseApp, Auth, GoogleAuthProvider, Persistence, PopupRedirectResolver>

export const sdk: RealFirebaseSdk = {
  initializeApp,
  deleteApp,
  initializeAuth,
  inMemoryPersistence,
  browserPopupRedirectResolver,
  newGoogleProvider: () => new GoogleAuthProvider(),
  signInWithPopup,
  signOut,
}
