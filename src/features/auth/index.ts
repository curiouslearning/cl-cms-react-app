import { lazy } from 'react'

export { SessionProvider } from './components/SessionProvider'
export { useCurrentUser, useSession, type SessionState } from './components/session-context'
export {
  canEdit,
  hasSection,
  isAdmin,
  meets,
  NAV_GROUPS,
  NAV_ITEMS,
  navGroupsFor,
  navItemsFor,
  normalizeRole,
  roleLabel,
  type NavGroup,
  type NavGroupId,
  type NavItem,
  type Requirement,
  type SectionPermissions,
} from './model/permissions'
export { RedirectIfSignedIn, RequireAudience, RequireSession } from './components/guards'

/** Lazy (spec 004, T027): only signed-out visitors need it, so it stays out of the start-up bundle. */
export const SignInPage = lazy(() => import('./components/SignInPage').then((m) => ({ default: m.SignInPage })))

/** Lazy (spec 004, T038, T051): it guards signed-in sections only, so it loads with them. */
export const RequireRole = lazy(() => import('./components/RequireRole').then((m) => ({ default: m.RequireRole })))
