import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { RouterProvider, type createBrowserRouter } from 'react-router'

import { SessionProvider } from '@/features/auth'
import { ApiProvider, type CmsApi } from '@/shared/api'
import { ConfirmProvider } from '@/shared/ui/confirm'
import { ToastProvider } from '@/shared/ui/toaster'

import { theme } from './theme'

type Router = ReturnType<typeof createBrowserRouter>

interface AppProps {
  readonly api: CmsApi
  readonly router: Router
}

export function App({ api, router }: AppProps) {
  return (
    <ThemeProvider theme={theme}>
      {/* enableColorScheme: native controls and scrollbars follow the light or dark scheme too. */}
      <CssBaseline enableColorScheme />
      <ApiProvider api={api}>
        <ToastProvider>
          <ConfirmProvider>
            <SessionProvider>
              <RouterProvider router={router} />
            </SessionProvider>
          </ConfirmProvider>
        </ToastProvider>
      </ApiProvider>
    </ThemeProvider>
  )
}
