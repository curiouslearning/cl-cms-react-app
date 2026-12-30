import { Suspense } from 'react'
import { Navigate, Outlet, type RouteObject } from 'react-router'

import { RedirectIfSignedIn, RequireAudience, RequireRole, RequireSession, SignInPage } from '@/features/auth'
// The publish feature's index exports its page lazily (T051), so this import adds no publish code at start-up.
import { PublishPage } from '@/features/publish'
import { PageLoadState } from '@/shared/ui/page'

import {
  ActivityLibraryPage,
  AppDetailPage,
  AppFormPage,
  AppListPage,
  ContentFormPage,
  HomePage,
  InventoryPage,
  LanguageAssetsPage,
  LanguageForm,
  LanguagePage,
  LanguagesPage,
  LibraryPage,
  GroupsPage,
  AssignmentPage,
  AssignmentsPage,
  ManifestsPage,
  NotFoundPage,
  RequirementsBuilderPage,
  RequirementVersionsPage,
  ReviewPage,
  SchemaBuilderPage,
  SchemaVersionPage,
  SchemaVersionsPage,
  SignedInShell,
  SnapshotPage,
  TokensPage,
  UiTextPage,
  UploadPage,
  AuditLogPage,
  UsersPage,
  VersionPage,
  WorklistPage,
} from './pages/lazyPages'
import { LibraryRedirect } from './pages/LibraryRedirect'
import { RequireReviewAssignments } from './pages/RequireReviewAssignments'
import { RequirementsRedirect } from './pages/RequirementsRedirect'
import { RouteErrorBoundary } from './pages/RouteErrorBoundary'

/** The sections, shown inside the signed-in layout. */
function sectionRoutes(): RouteObject[] {
  return [
    // Git Issue 111 (R-51): Home, what needs attention, opens at `/` (it used to redirect to `/languages`).
    { index: true, element: <HomePage /> },
    { path: 'languages', element: <LanguagesPage /> },
    // Spec 077 (US3): the add and edit forms are pages of their own, not children drawn under the list, so each address
    // has one page heading (the form's, or "Not authorized").
    {
      element: <RequireRole requires="editor" />,
      children: [
        { path: 'languages/new', element: <LanguageForm /> },
        { path: 'languages/:code/edit', element: <LanguageForm /> },
      ],
    },
    { path: 'languages/:code', element: <LanguagePage /> },
    // The former Graphemes and Words pages now live in the library (spec 016, FR-034); old links land in it, and the
    // old URL is replaced in history, so Back does not loop.
    {
      path: 'graphemes',
      children: [
        { index: true, element: <Navigate to="/library?tab=letters" replace /> },
        { path: 'new', element: <Navigate to="/library?tab=letters" replace /> },
        { path: ':id', element: <LibraryRedirect tab="letters" /> },
      ],
    },
    {
      path: 'words',
      children: [
        { index: true, element: <Navigate to="/library?tab=words" replace /> },
        { path: 'new', element: <Navigate to="/library?tab=words" replace /> },
        { path: ':id', element: <LibraryRedirect tab="words" /> },
      ],
    },
    { path: 'library', element: <LibraryPage /> },
    // Git Issue 41: what still needs a recording, reached from the library.
    { path: 'library/worklist', element: <WorklistPage /> },
    // Git Issue 58: one snapshot, reached from a version's page.
    { path: 'library/snapshots/:id', element: <SnapshotPage /> },
    // Git Issue #43: the parent app's UI text, in the language library group.
    { path: 'ui-text', element: <UiTextPage /> },
    // Git Issue 62 (R-65): review assignments, every role; editors assign, and the reviewer answers. Not found until the
    // server's review flow is on.
    {
      element: <RequireReviewAssignments />,
      children: [
        { path: 'review-assignments', element: <AssignmentsPage /> },
        { path: 'review-assignments/:id', element: <AssignmentPage /> },
      ],
    },
    { path: 'inventory', element: <InventoryPage /> },
    // Git Issue 58 (R-66): one version, reached from its number in the list.
    { path: 'inventory/versions/:id', element: <VersionPage /> },
    // Game asset requirements. The Asset requirements page is retired (Git Issue #75): its address opens the activity
    // library; the versions, the editor and language assets stay here until #75's open question is answered.
    {
      path: 'inventory/requirements',
      children: [
        { index: true, element: <RequirementsRedirect /> },
        // CLT-130: a language's asset set and its apps' checks.
        { path: 'language-assets', element: <LanguageAssetsPage /> },
        { path: ':engine/versions', element: <RequirementVersionsPage /> },
        { element: <RequireRole requires="admin" />, children: [{ path: ':engine/edit', element: <RequirementsBuilderPage /> }] },
      ],
    },
    // Git Issue 123 (R-52, R-53): the manifests of the API's Git Issue 121, every role; changes for editors. The old
    // curated manifests' redirect to the languages list (spec 023) is gone. Git Issue 116: one two-panel page is the
    // parent of both addresses, so choosing a manifest keeps the list; the page shows the selected one itself.
    {
      path: 'manifests',
      element: <ManifestsPage />,
      children: [
        { index: true, element: null },
        { path: ':id', element: null },
      ],
    },
    // Git Issue 65 (R-64): groups, every role; changes for editors. Two panels, as Manifests.
    {
      path: 'groups',
      element: <GroupsPage />,
      children: [
        { index: true, element: null },
        { path: ':id', element: null },
      ],
    },
    { path: 'upload', element: <UploadPage /> },
    { path: 'publish', element: <PublishPage /> },
    {
      path: 'apps',
      children: [
        { index: true, element: <AppListPage /> },
        {
          element: <RequireRole requires="admin" />,
          children: [
            { path: 'new', element: <AppFormPage /> },
            { path: ':id/edit', element: <AppFormPage /> },
            { path: ':id/schema', element: <SchemaBuilderPage /> },
          ],
        },
        { path: ':id', element: <AppDetailPage /> },
        { path: ':id/schema/versions', element: <SchemaVersionsPage /> },
        { path: ':id/schema/versions/:revision', element: <SchemaVersionPage /> },
        { element: <RequireRole requires="editor" />, children: [{ path: ':id/contents/new', element: <ContentFormPage /> }] },
        { path: ':id/contents/:contentId', element: <ContentFormPage /> },
      ],
    },
    // Git Issue #46 (F6): every game in three tiers, read only, for every role.
    { path: 'activity-library', element: <ActivityLibraryPage /> },
    { path: 'tokens', element: <TokensPage /> },
    {
      element: <RequireRole requires="admin" />,
      children: [
        { path: 'users', element: <UsersPage /> },
        // Git Issue 171 (R-54): the audit log.
        { path: 'audit-log', element: <AuditLogPage /> },
      ],
    },
    { path: '*', element: <NotFoundPage /> },
  ]
}

/**
 * Hints the browser to download Google sign-in's code while the sign-in page offers it (spec 010, research R3), so the
 * popup opens right after the click. `prefetch` itself is loaded on demand: it stays out of the start-up bundle.
 */
function hintGoogleSignIn(): void {
  void import('./prefetch').then((m) => m.prefetch(['google-sign-in'])).catch(() => undefined)
}

/** The URL map (specs/001-cms-frontend/contracts/routes.md), rendered by `AppRoutes` with `useRoutes`. */
export function createRoutes(): RouteObject[] {
  return [
    {
      // Last resort for failures outside any section (layout, guards, sign-in): a full-page message (FR-006).
      element: (
        <RouteErrorBoundary variant="page">
          <Outlet />
        </RouteErrorBoundary>
      ),
      children: [
        {
          element: <RedirectIfSignedIn />,
          children: [
            {
              path: 'sign-in',
              element: (
                <Suspense fallback={<PageLoadState />}>
                  <SignInPage onGoogleOffered={hintGoogleSignIn} />
                </Suspense>
              ),
            },
          ],
        },
        {
          element: <RequireSession />,
          children: [
            {
              element: (
                <Suspense fallback={<PageLoadState />}>
                  <SignedInShell />
                </Suspense>
              ),
              children: [
                {
                  // A section that crashes or whose code can't be downloaded keeps the header and nav usable
                  // (FR-004, FR-005). Choosing another section is a navigation, which clears the error.
                  element: (
                    <RouteErrorBoundary variant="section">
                      <Outlet />
                    </RouteErrorBoundary>
                  ),
                  children: [
                    // Git Issue 61: a reviewer's one page, and every section for staff only.
                    { element: <RequireAudience audience="reviewer" />, children: [{ path: 'review', element: <ReviewPage /> }] },
                    { element: <RequireAudience audience="staff" />, children: sectionRoutes() },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ]
}
