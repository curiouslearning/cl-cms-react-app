import { Navigate, type RouteObject } from 'react-router'

import { RedirectIfSignedIn, RequireRole, RequireSession, SignInPage } from '@/features/auth'
import { InventoryPage } from '@/features/inventory'
import { LanguageForm, LanguagesPage } from '@/features/languages'
import { ManifestEditorPage, ManifestListPage } from '@/features/manifests'
import { PublishPage } from '@/features/publish'
import { TokensPage } from '@/features/tokens'
import { UploadPage } from '@/features/upload'

import { AppLayout } from './layout/AppLayout'
import { NotFoundPage } from './pages/NotFoundPage'
import { PlaceholderPage } from './pages/PlaceholderPage'

/** The URL map (specs/001-cms-frontend/contracts/routes.md), shared by the browser router and tests. */
export function createRoutes(): RouteObject[] {
  return [
    {
      element: <RedirectIfSignedIn />,
      children: [{ path: 'sign-in', element: <SignInPage /> }],
    },
    {
      element: <RequireSession />,
      children: [
        {
          element: <AppLayout />,
          children: [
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
              children: [{ path: 'users', element: <PlaceholderPage title="User Management" /> }],
            },
            { path: '*', element: <NotFoundPage /> },
          ],
        },
      ],
    },
  ]
}
