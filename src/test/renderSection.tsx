import { render } from '@testing-library/react'
import { createMemoryRouter, Outlet, RouterProvider, type RouteObject } from 'react-router'

import { RequireSession } from '@/features/auth'
import { CurrentLanguageProvider, LANGUAGE_KEY, LanguageSelector } from '@/features/current-language'
import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { LocationProbe, TestProviders } from './providers'

/** The part of the signed-in shell a language-scoped section needs: the provider and the header's picker. */
function LanguageLayout() {
  return (
    <CurrentLanguageProvider>
      <LanguageSelector />
      <Outlet />
    </CurrentLanguageProvider>
  )
}

export interface RenderSectionOptions {
  readonly url: string
  readonly role?: Role
  readonly mock?: ReturnType<typeof createMockApi>
  /** Remembered language; nothing (English by default) unless given. */
  readonly language?: string
}

/**
 * Renders a language-scoped section (spec 007): `routes` under the session guard and the language layout, backed by
 * the mock API. Any other URL renders a `LocationProbe`, so navigation away can be asserted.
 */
export function renderSection(routes: RouteObject[], { url, role = 'user', mock, language }: RenderSectionOptions) {
  const api = mock ?? createMockApi({ signedInAs: role })
  window.localStorage.removeItem(LANGUAGE_KEY)
  if (language) window.localStorage.setItem(LANGUAGE_KEY, language)
  const router = createMemoryRouter(
    [
      { element: <RequireSession />, children: [{ element: <LanguageLayout />, children: routes }] },
      { path: '*', element: <LocationProbe /> },
    ],
    { initialEntries: [url] },
  )
  const view = render(
    <TestProviders api={api.api}>
      <RouterProvider router={router} />
    </TestProviders>,
  )
  return { ...view, ...api, router }
}
