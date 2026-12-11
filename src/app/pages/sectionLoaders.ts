/** How each section's code is fetched, for the lazy pages (`lazyPages.ts`). Prefetching never calls these (T049). */
export const loadLanguages = () => import('@/features/languages')
export const loadLibrary = () => import('@/features/library')
// Git Issue #43: the parent app's UI text.
export const loadUiText = () => import('@/features/ui-text')
export const loadInventory = () => import('@/features/inventory')
export const loadManifests = () => import('@/features/manifests')
export const loadUpload = () => import('@/features/upload')
export const loadTokens = () => import('@/features/tokens')
export const loadUsers = () => import('@/features/users')
export const loadApps = () => import('@/features/apps')
// Git Issue #46: the activity library.
export const loadActivityLibrary = () => import('@/features/activity-library')
// POC (CLT-129): game asset requirements.
export const loadRequirements = () => import('@/features/requirements')
