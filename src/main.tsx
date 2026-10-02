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

const { api, mockControls } = createApi(import.meta.env)
if (mockControls && import.meta.env.DEV) {
  // Manual QA handle: cmsMock.failNext('Boom'), cmsMock.failNextNetwork(), cmsMock.setOffline(true),
  // cmsMock.expireSession(), cmsMock.failNextPublish('…')
  Object.assign(window, { cmsMock: mockControls })
}

const router = createBrowserRouter(createRoutes(), { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' })

createRoot(rootElement).render(
  <StrictMode>
    <App api={api} router={router} />
  </StrictMode>,
)
