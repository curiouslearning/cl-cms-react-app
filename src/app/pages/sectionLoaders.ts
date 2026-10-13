/** How each section's code is fetched, for the lazy pages (`lazyPages.ts`). Prefetching never calls these (T049). */
export const loadLanguages = () => import('@/features/languages')
export const loadGraphemes = () => import('@/features/graphemes')
export const loadWords = () => import('@/features/words')
export const loadInventory = () => import('@/features/inventory')
export const loadManifests = () => import('@/features/manifests')
export const loadUpload = () => import('@/features/upload')
export const loadTokens = () => import('@/features/tokens')
export const loadUsers = () => import('@/features/users')
