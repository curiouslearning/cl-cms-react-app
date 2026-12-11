import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'

import { App } from '@/app/App'
import { AppRoutes } from '@/app/AppRoutes'
import { StartupFailure } from '@/app/pages/RouteErrorPage'
import { createApi } from '@/shared/api'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element #root not found')
}
const root = createRoot(rootElement)

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

// The data layer (mock or HTTP client) is imported on demand before the first render (spec 004, T003). If it fails to
// load, the start-up failure page replaces "Loading the CMS…" (spec 077, US1).
void createApi(import.meta.env).then(({ api, mockControls }) => {
  if (mockControls && import.meta.env.DEV) {
    // Manual QA handle: cmsMock.failNext('Boom'), cmsMock.failNextNetwork(), cmsMock.setOffline(true),
    // cmsMock.expireSession(), cmsMock.failNextPublish('…'),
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
}, (error: unknown) => {
  root.render(<StartupFailure error={error} />)
})
