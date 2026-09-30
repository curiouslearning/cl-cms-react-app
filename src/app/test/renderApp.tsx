import { render } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'

import { createMockApi, type MockApiOptions } from '@/shared/api'

import { App } from '../App'
import { createRoutes } from '../routes'

export interface RenderAppOptions extends MockApiOptions {
  readonly url?: string
}

/** Renders the whole app at `url` against a fresh mock API. */
export function renderApp({ url = '/', ...mockOptions }: RenderAppOptions = {}) {
  const { api, controls } = createMockApi(mockOptions)
  const router = createMemoryRouter(createRoutes(), { initialEntries: [url] })
  const view = render(<App api={api} router={router} />)
  return { ...view, api, controls, router }
}
