import { Suspense } from 'react'
import { Navigate, type RouteObject } from 'react-router'

import { RedirectIfSignedIn, RequireSession, SignInPage } from '@/features/auth'
import { LoadState } from '@/shared/ui/page'

import {
  InventoryPage,
  LanguageForm,
  LanguagesPage,
  ManifestEditorPage,
  ManifestListPage,
  NotFoundPage,
  PublishPage,
  RequireRole,
  SignedInShell,
  TokensPage,
  UploadPage,
  UsersPage,
} from './pages/lazyPages'
import { RouteErrorPage } from './pages/RouteErrorPage'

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
    { path: 'inventory', element: <InventoryPage /> },
    {
      path: 'manifests',
      children: [
        { index: true, element: <ManifestListPage /> },
        { element: <RequireRole requires="editor" />, children: [{ path: 'new', element: <ManifestEditorPage /> }] },
        { path: ':id', element: <ManifestEditorPage /> },
      ],
    },
    { path: 'upload', element: <UploadPage /> },
    { path: 'publish', element: <PublishPage /> },
    { path: 'tokens', element: <TokensPage /> },
    {
      element: <RequireRole requires="admin" />,
      children: [{ path: 'users', element: <UsersPage /> }],
    },
    { path: '*', element: <NotFoundPage /> },
  ]
}

/** The URL map (specs/001-cms-frontend/contracts/routes.md), shared by the browser router and tests. */
export function createRoutes(): RouteObject[] {
  return [
    {
      // Last resort for failures outside any section (layout, guards, sign-in): a full-page message (FR-006).
      errorElement: <RouteErrorPage variant="page" />,
      children: [
        {
          element: <RedirectIfSignedIn />,
          children: [
            {
              path: 'sign-in',
              element: (
                <Suspense fallback={<LoadState />}>
                  <SignInPage />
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
                <Suspense fallback={<LoadState />}>
                  <SignedInShell />
                </Suspense>
              ),
              children: [
                {
                  // A section that crashes or whose code can't be downloaded keeps the header and nav usable
                  // (FR-004, FR-005). Choosing another section is a navigation, which clears the error.
                  errorElement: <RouteErrorPage variant="section" />,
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
