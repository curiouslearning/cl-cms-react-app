import { render } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'

import { createMockApi, type MockApiOptions, type MockControls } from '@/shared/api'

import { App } from '../App'
import { createRoutes } from '../routes'

export interface RenderAppOptions extends MockApiOptions {
  readonly url?: string
  /** Runs before the first render, e.g. to simulate an outage for the start-up session check. */
  readonly beforeRender?: (controls: MockControls) => void
}

/** Renders the whole app at `url` against a fresh mock API. */
export function renderApp({ url = '/', beforeRender, ...mockOptions }: RenderAppOptions = {}) {
  const { api, controls } = createMockApi(mockOptions)
  beforeRender?.(controls)
  const router = createMemoryRouter(createRoutes(), { initialEntries: [url] })
  const view = render(<App api={api} router={router} />)
  return { ...view, api, controls, router }
}
