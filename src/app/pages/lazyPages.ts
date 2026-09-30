import { lazy } from 'react'

// Sections load on first visit, keeping the entry chunk small (Constitution VII). The publish feature is already in
// the entry chunk because the layout's delivery banner uses it.
export const LanguagesPage = lazy(() => import('@/features/languages').then((m) => ({ default: m.LanguagesPage })))
export const LanguageForm = lazy(() => import('@/features/languages').then((m) => ({ default: m.LanguageForm })))
export const InventoryPage = lazy(() => import('@/features/inventory').then((m) => ({ default: m.InventoryPage })))
export const ManifestListPage = lazy(() => import('@/features/manifests').then((m) => ({ default: m.ManifestListPage })))
export const ManifestEditorPage = lazy(() => import('@/features/manifests').then((m) => ({ default: m.ManifestEditorPage })))
export const UploadPage = lazy(() => import('@/features/upload').then((m) => ({ default: m.UploadPage })))
export const TokensPage = lazy(() => import('@/features/tokens').then((m) => ({ default: m.TokensPage })))
export const UsersPage = lazy(() => import('@/features/users').then((m) => ({ default: m.UsersPage })))
