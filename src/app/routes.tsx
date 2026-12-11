import { Suspense } from 'react'
import { Navigate, Outlet, type RouteObject } from 'react-router'

import { RedirectIfSignedIn, RequireRole, RequireSession, SignInPage } from '@/features/auth'
// The publish feature's index exports its page lazily (T051), so this import adds no publish code at start-up.
import { PublishPage } from '@/features/publish'
import { PageLoadState } from '@/shared/ui/page'

import {
  ActivityLibraryPage,
  AppDetailPage,
  AppFormPage,
  AppListPage,
  ContentFormPage,
  InventoryPage,
  LanguageAssetsPage,
  LanguageForm,
  LanguagePage,
  LanguagesPage,
  LibraryPage,
  NotFoundPage,
  RequirementsBuilderPage,
  RequirementsPage,
  RequirementVersionsPage,
  SchemaBuilderPage,
  SchemaVersionPage,
  SchemaVersionsPage,
  SignedInShell,
  TokensPage,
  UiTextPage,
  UploadPage,
  UsersPage,
} from './pages/lazyPages'
import { LibraryRedirect } from './pages/LibraryRedirect'
import { RouteErrorBoundary } from './pages/RouteErrorBoundary'

/** The sections, shown inside the signed-in layout. */
function sectionRoutes(): RouteObject[] {
  return [
    { index: true, element: <Navigate to="/languages" replace /> },
    {
      path: 'languages',
      element: <LanguagesPage />,
      children: [
        {
          element: <RequireRole requires="editor" />,
          children: [
            { path: 'new', element: <LanguageForm /> },
            { path: ':code/edit', element: <LanguageForm /> },
          ],
        },
      ],
    },
    // Spec 024 (CLT-214): a language's page (Apps and Details tabs). A sibling, not a child: the list page would render
    // around a child. `languages/new` (static) still outranks it, and `:code/edit` still matches the child above.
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
    // Git Issue #43: the parent app's UI text, in the language library group.
    { path: 'ui-text', element: <UiTextPage /> },
    { path: 'inventory', element: <InventoryPage /> },
    // POC (CLT-129): game asset requirements, in the inventory section until CLT-132's screen exists.
    {
      path: 'inventory/requirements',
      children: [
        { index: true, element: <RequirementsPage /> },
        // CLT-130: a language's asset set and its apps' checks.
        { path: 'language-assets', element: <LanguageAssetsPage /> },
        { path: ':engine/versions', element: <RequirementVersionsPage /> },
        { element: <RequireRole requires="admin" />, children: [{ path: ':engine/edit', element: <RequirementsBuilderPage /> }] },
      ],
    },
    // Manifest v2 (spec 023, CLT-215): curated manifests are gone; old links land on the languages list, replacing the
    // history entry. Spec 044 deleted the pages.
    { path: 'manifests/*', element: <Navigate to="/languages" replace /> },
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
      children: [{ path: 'users', element: <UsersPage /> }],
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
                  children: sectionRoutes(),
                },
              ],
            },
          ],
        },
      ],
    },
  ]
}
