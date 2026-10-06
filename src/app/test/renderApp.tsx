import { render } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'

import { createMockApi, type MockApiOptions, type MockControls } from '@/shared/api/mock/createMockApi'
import { createHttpApi } from '@/shared/api/http/createHttpApi'
import { fakeFetch } from '@/test/fakeFetch'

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

/** Renders the whole app at `url` against the HTTP client and a fake server (`fakeFetch` routes). */
export function renderHttpApp({ url = '/', routes }: { readonly url?: string; readonly routes: Parameters<typeof fakeFetch>[0] }) {
  const server = fakeFetch(routes)
  const api = createHttpApi({ baseUrl: '', fetch: server.fetch })
  const router = createMemoryRouter(createRoutes(), { initialEntries: [url] })
  const view = render(<App api={api} router={router} />)
  return { ...view, api, server, router }
}
