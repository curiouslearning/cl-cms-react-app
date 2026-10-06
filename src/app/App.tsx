import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import type { ReactNode } from 'react'

import { SessionProvider } from '@/features/auth'
import { ApiProvider, type CmsApi } from '@/shared/api'

import { theme } from './theme'

interface AppProps {
  readonly api: CmsApi
  /** The router with the app's routes: `<BrowserRouter>` in the browser, `<MemoryRouter>` in tests. */
  readonly children: ReactNode
}

export function App({ api, children }: AppProps) {
  return (
    <ThemeProvider theme={theme}>
      {/* enableColorScheme: native controls and scrollbars follow the light or dark scheme too. */}
      <CssBaseline enableColorScheme />
      <ApiProvider api={api}>
        {/* Toasts and confirmations are signed-in only: they live in the lazily loaded shell (T038). */}
        <SessionProvider>{children}</SessionProvider>
      </ApiProvider>
    </ThemeProvider>
  )
}
