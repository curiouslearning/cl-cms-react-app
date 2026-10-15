import { useRoutes } from 'react-router'

import { createRoutes } from './routes'

const routes = createRoutes()

/** The CMS's routes, matched declaratively inside a `BrowserRouter` (or a `MemoryRouter` in tests). */
export function AppRoutes() {
  return useRoutes(routes)
}
