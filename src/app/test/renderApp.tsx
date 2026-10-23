import { act, render } from '@testing-library/react'
import { MemoryRouter, type Location, type To } from 'react-router'

import type { CmsApi } from '@/shared/api'
import { createHttpApi } from '@/shared/api/http/createHttpApi'
import { createMockApi, type MockApiOptions, type MockControls } from '@/shared/api/mock/createMockApi'
import { testGoogleSignIn } from '@/test/googleSignIn'
import { fakeFetch } from '@/test/fakeFetch'

import { App } from '../App'
import { AppRoutes } from '../AppRoutes'
import { RouterSpy, type RouterRecord } from './RouterSpy'

export interface RenderAppOptions extends MockApiOptions {
  readonly url?: string
  /** Runs before the first render, e.g. to simulate an outage for the start-up session check. */
  readonly beforeRender?: (controls: MockControls) => void
}

/** The current location and a way to navigate, read from inside the app's router (as `router.state` / `navigate`). */
export interface TestRouter {
  readonly state: { readonly location: Location }
  navigate(to: To | number): Promise<void>
}

function testRouter(record: RouterRecord): TestRouter {
  return {
    get state() {
      if (!record.location) throw new Error('the app has not rendered yet')
      return { location: record.location }
    },
    async navigate(to) {
      const go = record.navigate
      if (!go) throw new Error('the app has not rendered yet')
      await act(async () => {
        await (typeof to === 'number' ? go(to) : go(to))
      })
    },
  }
}

/** Renders the whole app at `url` against `api`, routed as in the browser (declaratively, T039). */
export function renderAppWithApi(api: CmsApi, { url = '/' }: { readonly url?: string } = {}) {
  const record: RouterRecord = {}
  const view = render(
    <App api={api}>
      <MemoryRouter initialEntries={[url]}>
        <AppRoutes />
        <RouterSpy record={record} />
      </MemoryRouter>
    </App>,
  )
  return { ...view, router: testRouter(record) }
}

/** Renders the whole app at `url` against a fresh mock API. */
export function renderApp({ url = '/', beforeRender, ...mockOptions }: RenderAppOptions = {}) {
  const { api, controls } = createMockApi(mockOptions)
  beforeRender?.(controls)
  return { ...renderAppWithApi(api, { url }), api, controls }
}

/** Renders the whole app at `url` against the HTTP client and a fake server (`fakeFetch` routes). */
export function renderHttpApp({ url = '/', routes }: { readonly url?: string; readonly routes: Parameters<typeof fakeFetch>[0] }) {
  const server = fakeFetch(routes)
  const api = createHttpApi({ baseUrl: '', fetch: server.fetch, googleSignIn: testGoogleSignIn })
  return { ...renderAppWithApi(api, { url }), api, server }
}
