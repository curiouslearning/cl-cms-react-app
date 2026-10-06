import { lazy } from 'react'

// Sections load on first visit, keeping the start-up bundle small (Constitution VII). They render inside the signed-in
// shell, itself lazy (`routes.tsx`, T038), whose Suspense shows the loading state. The sign-in page and the delivery
// banner are lazy in their own feature entries.
export const LanguagesPage = lazy(() => import('@/features/languages').then((m) => ({ default: m.LanguagesPage })))
export const LanguageForm = lazy(() => import('@/features/languages').then((m) => ({ default: m.LanguageForm })))
export const InventoryPage = lazy(() => import('@/features/inventory').then((m) => ({ default: m.InventoryPage })))
export const ManifestListPage = lazy(() => import('@/features/manifests').then((m) => ({ default: m.ManifestListPage })))
export const ManifestEditorPage = lazy(() => import('@/features/manifests').then((m) => ({ default: m.ManifestEditorPage })))
export const UploadPage = lazy(() => import('@/features/upload').then((m) => ({ default: m.UploadPage })))
export const TokensPage = lazy(() => import('@/features/tokens').then((m) => ({ default: m.TokensPage })))
export const UsersPage = lazy(() => import('@/features/users').then((m) => ({ default: m.UsersPage })))
export const PublishPage = lazy(() => import('@/features/publish/components/PublishPage').then((m) => ({ default: m.PublishPage })))
export const NotFoundPage = lazy(() => import('./NotFoundPage').then((m) => ({ default: m.NotFoundPage })))
export const RequireRole = lazy(() => import('@/features/auth/components/RequireRole').then((m) => ({ default: m.RequireRole })))

/**
 * The signed-in shell (header, navigation, delivery status, toasts, confirmations), loaded after the session check
 * (T038). If its code can't be downloaded, the page-level error screen offers a reload.
 */
export const SignedInShell = lazy(() => import('../layout/SignedInShell'))
