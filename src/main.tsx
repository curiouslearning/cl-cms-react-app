import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'

import { App } from '@/app/App'
import { createRoutes } from '@/app/routes'
import { createApi } from '@/shared/api'
import './index.css'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element #root not found')
}
const root = createRoot(rootElement)

const router = createBrowserRouter(createRoutes(), { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' })

// The data layer (mock or HTTP client) is imported on demand before the first render (spec 004, T003).
void createApi(import.meta.env).then(({ api, mockControls }) => {
  if (mockControls && import.meta.env.DEV) {
    // Manual QA handle: cmsMock.failNext('Boom'), cmsMock.failNextNetwork(), cmsMock.setOffline(true),
    // cmsMock.expireSession(), cmsMock.failNextPublish('…')
    Object.assign(window, { cmsMock: mockControls })
  }
  root.render(
    <StrictMode>
      <App api={api} router={router} />
    </StrictMode>,
  )
})
