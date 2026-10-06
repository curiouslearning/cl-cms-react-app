/** How each section's code is fetched, for the lazy pages (`lazyPages.ts`). Prefetching never calls these (T049). */
export const loadLanguages = () => import('@/features/languages')
export const loadInventory = () => import('@/features/inventory')
export const loadManifests = () => import('@/features/manifests')
export const loadUpload = () => import('@/features/upload')
export const loadPublish = () => import('@/features/publish/components/PublishPage')
export const loadTokens = () => import('@/features/tokens')
export const loadUsers = () => import('@/features/users')
