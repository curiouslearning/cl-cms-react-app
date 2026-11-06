import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'

import { RequireSession } from '@/features/auth'
import { LANGUAGE_KEY } from '@/features/current-language'
import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { LanguageLayout } from './LanguageLayout'
import { LocationProbe, TestProviders } from './providers'

export interface RenderSectionOptions {
  readonly url: string
  readonly role?: Role
  readonly mock?: ReturnType<typeof createMockApi>
  /** Remembered language; nothing (English by default) unless given. */
  readonly language?: string
  /** Show the layout's language picker (default). Off for pages that carry their own, such as the library. */
  readonly picker?: boolean
}

/**
 * Renders a language-scoped section (spec 007): `routes` under the session guard and the language layout, backed by
 * the mock API. Any other URL renders a `LocationProbe`, so navigation away can be asserted.
 */
export function renderSection(routes: RouteObject[], { url, role = 'user', mock, language, picker = true }: RenderSectionOptions) {
  const api = mock ?? createMockApi({ signedInAs: role })
  window.localStorage.removeItem(LANGUAGE_KEY)
  if (language) window.localStorage.setItem(LANGUAGE_KEY, language)
  const router = createMemoryRouter(
    [
      { element: <RequireSession />, children: [{ element: <LanguageLayout picker={picker} />, children: routes }] },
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
