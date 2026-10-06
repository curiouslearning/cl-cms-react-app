import { lazy } from 'react'

export { SessionProvider } from './components/SessionProvider'
export { useCurrentUser, useSession, type SessionState } from './components/session-context'
export { canEdit, isAdmin, meets, navItemsFor, normalizeRole, type NavItem, type Requirement } from './model/permissions'
export { RedirectIfSignedIn, RequireRole, RequireSession } from './components/guards'

/** Lazy (spec 004, T027): only signed-out visitors need it, so it stays out of the start-up bundle. */
export const SignInPage = lazy(() => import('./components/SignInPage').then((m) => ({ default: m.SignInPage })))
