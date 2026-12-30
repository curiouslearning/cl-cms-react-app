/** How each section's code is fetched, for the lazy pages (`lazyPages.ts`). Prefetching never calls these (T049). */
export const loadLanguages = () => import('@/features/languages')
export const loadLibrary = () => import('@/features/library')
// Git Issue 41: the recording worklist, reached from the library.
export const loadWorklist = () => import('@/features/worklist')
// Git Issue #43: the parent app's UI text.
export const loadUiText = () => import('@/features/ui-text')
// Git Issue 62: the review assignments.
export const loadReviewAssignments = () => import('@/features/review-assignments')
export const loadInventory = () => import('@/features/inventory')
export const loadUpload = () => import('@/features/upload')
export const loadTokens = () => import('@/features/tokens')
export const loadUsers = () => import('@/features/users')
export const loadApps = () => import('@/features/apps')
// Git Issue #46: the activity library.
export const loadActivityLibrary = () => import('@/features/activity-library')
// Game asset requirements: versions, the editor and language assets (Git Issue #75).
export const loadRequirements = () => import('@/features/requirements')
// Git Issue 111: Home, what needs attention.
export const loadHome = () => import('@/features/home')
// Git Issue 61: the outside reviewer's page.
export const loadReview = () => import('@/features/review')
// Git Issue 123: the manifests.
export const loadManifests = () => import('@/features/manifests')
// Git Issue 65: the groups.
export const loadGroups = () => import('@/features/groups')
// Git Issue 171: the audit log.
export const loadAuditLog = () => import('@/features/audit-log')
