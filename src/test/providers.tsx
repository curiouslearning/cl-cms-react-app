import { ThemeProvider } from '@mui/material/styles'
import type { ReactNode } from 'react'
import { useLocation } from 'react-router'

import { theme } from '@/app/theme'
import { SessionProvider } from '@/features/auth'
import { ApiProvider, type CmsApi } from '@/shared/api'
import { ConfirmProvider } from '@/shared/ui/confirm'
import { ToastProvider } from '@/shared/ui/toaster'

/** Shows the router location so tests can assert navigation by reading it. */
export function LocationProbe() {
  const location = useLocation()
  return <output aria-label="Current location">{location.pathname}</output>
}

export function TestProviders({ api, children }: { readonly api: CmsApi; readonly children: ReactNode }) {
  return (
    <ThemeProvider theme={theme}>
      <ApiProvider api={api}>
        <ToastProvider>
          <ConfirmProvider>
            <SessionProvider>{children}</SessionProvider>
          </ConfirmProvider>
        </ToastProvider>
      </ApiProvider>
    </ThemeProvider>
  )
}
