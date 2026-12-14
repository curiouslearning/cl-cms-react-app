import { StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { BrowserRouter } from 'react-router'

import { createApi, type ApiEnv } from '@/shared/api'

import { App } from './App'
import { AppRoutes } from './AppRoutes'
import { StartupFailure } from './pages/RouteErrorPage'

/**
 * Starts the CMS in `rootElement`, the `#root` that `index.html` serves holding "Loading the CMS…" (`main.tsx` calls
 * it with the build settings). The data layer (mock or HTTP client) is imported on demand before the first render
 * (spec 004, T003); if it fails to load, the start-up failure page replaces the placeholder (spec 077, US1). `load` is
 * replaceable for tests.
 */
export function boot(rootElement: HTMLElement | null, env: ApiEnv, load: typeof createApi = createApi): Promise<Root> {
  if (!rootElement) {
    throw new Error('Root element #root not found')
  }
  const root = createRoot(rootElement)
  const basename = env.BASE_URL.replace(/\/$/, '') || '/'

  return load(env).then(
    ({ api, mockControls }) => {
      if (mockControls && env.DEV) {
        // Manual QA handle: cmsMock.failNext('Boom'), cmsMock.failNextNetwork(), cmsMock.setOffline(true),
        // cmsMock.expireSession(),
        // cmsMock.setProvider('firebase') + reload for Google sign-in, cmsMock.nextGoogleSignIn({ email } | { failure })
        Object.assign(window, { cmsMock: mockControls })
      }
      root.render(
        <StrictMode>
          <App api={api}>
            <BrowserRouter basename={basename}>
              <AppRoutes />
            </BrowserRouter>
          </App>
        </StrictMode>,
      )
      return root
    },
    (error: unknown) => {
      root.render(<StartupFailure error={error} />)
      return root
    },
  )
}
