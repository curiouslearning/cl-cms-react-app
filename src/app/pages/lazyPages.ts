import { lazy } from 'react'

import {
  loadActivityLibrary,
  loadApps,
  loadAuditLog,
  loadHome,
  loadInventory,
  loadLanguages,
  loadLibrary,
  loadGroups,
  loadManifests,
  loadRequirements,
  loadReview,
  loadReviewAssignments,
  loadTokens,
  loadUiText,
  loadUpload,
  loadUsers,
  loadWorklist,
} from './sectionLoaders'

// Sections load on first visit, keeping the start-up bundle small (Constitution VII). They render inside the signed-in
// shell, itself lazy (`routes.tsx`, T038), whose Suspense shows the loading state. The sign-in page is lazy in its own
// feature entry.
// Git Issue 111: Home, at `/`.
export const HomePage = lazy(() => loadHome().then((m) => ({ default: m.HomePage })))
export const LanguagesPage = lazy(() => loadLanguages().then((m) => ({ default: m.LanguagesPage })))
export const LanguageForm = lazy(() => loadLanguages().then((m) => ({ default: m.LanguageForm })))
// Spec 024 (CLT-214): a language's page, in the languages chunk.
export const LanguagePage = lazy(() => loadLanguages().then((m) => ({ default: m.LanguagePage })))
export const LibraryPage = lazy(() => loadLibrary().then((m) => ({ default: m.LibraryPage })))
// Git Issue 58: one library snapshot, and where one content version came from.
export const SnapshotPage = lazy(() => loadLibrary().then((m) => ({ default: m.SnapshotPage })))
export const WorklistPage = lazy(() => loadWorklist().then((m) => ({ default: m.WorklistPage })))
export const UiTextPage = lazy(() => loadUiText().then((m) => ({ default: m.UiTextPage })))
// Git Issue 62: the review assignments and one of them (`/review-assignments` and `/review-assignments/:id`).
export const AssignmentsPage = lazy(() => loadReviewAssignments().then((m) => ({ default: m.AssignmentsPage })))
export const AssignmentPage = lazy(() => loadReviewAssignments().then((m) => ({ default: m.AssignmentPage })))
export const InventoryPage = lazy(() => loadInventory().then((m) => ({ default: m.InventoryPage })))
export const VersionPage = lazy(() => loadInventory().then((m) => ({ default: m.VersionPage })))
export const UploadPage = lazy(() => loadUpload().then((m) => ({ default: m.UploadPage })))
export const TokensPage = lazy(() => loadTokens().then((m) => ({ default: m.TokensPage })))
export const UsersPage = lazy(() => loadUsers().then((m) => ({ default: m.UsersPage })))
// Git Issue 171: the audit log, admins only.
export const AuditLogPage = lazy(() => loadAuditLog().then((m) => ({ default: m.AuditLogPage })))
export const ContentFormPage = lazy(() => loadApps().then((m) => ({ default: m.ContentFormPage })))
export const AppDetailPage = lazy(() => loadApps().then((m) => ({ default: m.AppDetailPage })))
export const AppFormPage = lazy(() => loadApps().then((m) => ({ default: m.AppFormPage })))
export const AppListPage = lazy(() => loadApps().then((m) => ({ default: m.AppListPage })))
export const SchemaBuilderPage = lazy(() => loadApps().then((m) => ({ default: m.SchemaBuilderPage })))
export const SchemaVersionPage = lazy(() => loadApps().then((m) => ({ default: m.SchemaVersionPage })))
export const SchemaVersionsPage = lazy(() => loadApps().then((m) => ({ default: m.SchemaVersionsPage })))
export const ActivityLibraryPage = lazy(() => loadActivityLibrary().then((m) => ({ default: m.ActivityLibraryPage })))
export const LanguageAssetsPage = lazy(() => loadRequirements().then((m) => ({ default: m.LanguageAssetsPage })))
export const RequirementsBuilderPage = lazy(() => loadRequirements().then((m) => ({ default: m.RequirementsBuilderPage })))
export const RequirementVersionsPage = lazy(() => loadRequirements().then((m) => ({ default: m.RequirementVersionsPage })))
// Git Issue 123 and 116: the Manifests page, the list and the selected manifest (`/manifests` and `/manifests/:id`).
export const ManifestsPage = lazy(() => loadManifests().then((m) => ({ default: m.ManifestsPage })))
// Git Issue 65: the Groups page, the list and the chosen group (`/groups` and `/groups/:id`).
export const GroupsPage = lazy(() => loadGroups().then((m) => ({ default: m.GroupsPage })))
// Git Issue 61: the outside reviewer's one page (`/review`).
export const ReviewPage = lazy(() => loadReview().then((m) => ({ default: m.ReviewPage })))
export const NotFoundPage = lazy(() => import('./NotFoundPage').then((m) => ({ default: m.NotFoundPage })))

/**
 * The signed-in shell (header, navigation, toasts, confirmations), loaded after the session check
 * (T038). If its code can't be downloaded, the page-level error screen offers a reload.
 */
export const SignedInShell = lazy(() => import('../layout/SignedInShell'))
