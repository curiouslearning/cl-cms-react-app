import { RouterProvider, type createBrowserRouter } from 'react-router'

import { SessionProvider } from '@/features/auth'
import { ApiProvider, type CmsApi } from '@/shared/api'
import { ConfirmProvider } from '@/shared/ui/confirm'
import { ToastProvider } from '@/shared/ui/toaster'

type Router = ReturnType<typeof createBrowserRouter>

interface AppProps {
  readonly api: CmsApi
  readonly router: Router
}

export function App({ api, router }: AppProps) {
  return (
    <ApiProvider api={api}>
      <ToastProvider>
        <ConfirmProvider>
          <SessionProvider>
            <RouterProvider router={router} />
          </SessionProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ApiProvider>
  )
}
