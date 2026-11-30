import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { RequireRole, RequireSession } from '@/features/auth'
import { createMockApi, type MockApiOptions, type MockControls } from '@/shared/api/mock/createMockApi'
import { LocationProbe, TestProviders } from '@/test/providers'

import { ManifestEditorPage } from '../components/ManifestEditorPage'
import { ManifestListPage } from '../components/ManifestListPage'

/**
 * Spec 023 (CLT-215): the app redirects `/manifests*` to the languages list, so the hidden pages are tested on their
 * own routes, mounted as the app mounted them before. CLT-221 deletes the pages and this helper.
 */
export function renderManifests({
  url,
  beforeRender,
  ...mockOptions
}: MockApiOptions & { readonly url: string; readonly beforeRender?: (controls: MockControls) => void }) {
  const { api, controls } = createMockApi(mockOptions)
  beforeRender?.(controls)
  const router = createMemoryRouter(
    [
      {
        element: <RequireSession />,
        children: [
          { path: '/manifests', element: <ManifestListPage /> },
          { element: <RequireRole requires="editor" />, children: [{ path: '/manifests/new', element: <ManifestEditorPage /> }] },
          { path: '/manifests/:id', element: <ManifestEditorPage /> },
        ],
      },
      { path: '*', element: <LocationProbe /> },
    ],
    { initialEntries: [url] },
  )
  const view = render(
    <TestProviders api={api}>
      <RouterProvider router={router} />
    </TestProviders>,
  )
  return { ...view, api, controls, router }
}
