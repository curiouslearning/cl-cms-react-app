/**
 * How each section's code is fetched: used by the lazy pages (`lazyPages.ts`) and by idle prefetching
 * (`../prefetch.ts`, T041), so both share one module cache and a prefetched section opens at once.
 */
export const loadLanguages = () => import('@/features/languages')
export const loadInventory = () => import('@/features/inventory')
export const loadManifests = () => import('@/features/manifests')
export const loadUpload = () => import('@/features/upload')
export const loadPublish = () => import('@/features/publish/components/PublishPage')
export const loadTokens = () => import('@/features/tokens')
export const loadUsers = () => import('@/features/users')

/** The section behind each side-navigation address. */
export const SECTION_LOADERS: Readonly<Record<string, () => Promise<unknown>>> = {
  '/languages': loadLanguages,
  '/inventory': loadInventory,
  '/manifests': loadManifests,
  '/upload': loadUpload,
  '/publish': loadPublish,
  '/tokens': loadTokens,
  '/users': loadUsers,
}
