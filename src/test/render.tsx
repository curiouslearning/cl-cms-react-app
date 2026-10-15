import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { createMemoryRouter, parsePath, RouterProvider, type RouteObject } from 'react-router'

import { RequireSession } from '@/features/auth'
import { type CmsApi, type Role } from '@/shared/api'
import { createMockApi, type MockControls } from '@/shared/api/mock/createMockApi'

import { LocationProbe, TestProviders } from './providers'

export interface RenderRouteOptions {
  /** Route pattern the element is mounted at (default `/`). */
  readonly path?: string
  /** Initial URL (default: `path`). */
  readonly url?: string
  readonly role?: Role
  readonly api?: CmsApi
  readonly controls?: MockControls
  readonly routes?: RouteObject[]
  /** Router location state for the initial URL. */
  readonly state?: unknown
  /** Mount the page behind `RequireSession`, as the app does. Defaults to `true` when `role` is given. */
  readonly requireSession?: boolean
}

/**
 * Renders one page inside the app providers and a memory router, backed by the mock API. Any other URL renders a
 * `LocationProbe`, so navigation away can be asserted.
 */
export function renderRoute(element: ReactElement, options: RenderRouteOptions = {}) {
  const mock =
    options.api && options.controls
      ? { api: options.api, controls: options.controls }
      : createMockApi(options.role ? { signedInAs: options.role } : {})
  const path = options.path ?? '/'
  const page: RouteObject =
    (options.requireSession ?? options.role !== undefined)
      ? { element: <RequireSession />, children: [{ path, element }] }
      : { path, element }
  const router = createMemoryRouter(
    [page, ...(options.routes ?? []), { path: '*', element: <LocationProbe /> }],
    { initialEntries: [{ ...parsePath(options.url ?? path), state: options.state }] },
  )
  const view = render(
    <TestProviders api={mock.api}>
      <RouterProvider router={router} />
    </TestProviders>,
  )
  return { ...view, ...mock, router }
}
