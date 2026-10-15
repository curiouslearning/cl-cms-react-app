import { useEffect } from 'react'

import { useCurrentUser } from '@/features/auth'
import { CurrentLanguageProvider } from '@/features/current-language'
import { ConfirmProvider } from '@/shared/ui/confirm'
import { ToastProvider } from '@/shared/ui/toaster'

import { reloadPage } from '../pages/reload'
import { likelyNext, prefetch } from '../prefetch'
import { AppLayout } from './AppLayout'

/**
 * Everything a signed-in visit needs and a signed-out one doesn't (spec 004, T038): the header, side navigation,
 * delivery status, toasts, confirmations and the chosen language (spec 007). `routes.tsx` loads it on demand after the session check, so the
 * start-up bundle holds only the providers, guards, session check and the error and unavailable screens. Once it
 * renders, it prefetches the confirmation dialog and the person's sections while the browser is idle.
 */
export default function SignedInShell() {
  const { role } = useCurrentUser()
  // Once the shell is up, fetch the likely-next code while the browser is idle (T041).
  useEffect(() => prefetch(likelyNext(role)), [role])
  return (
    <ToastProvider>
      <ConfirmProvider onReload={reloadPage}>
        <CurrentLanguageProvider>
          <AppLayout />
        </CurrentLanguageProvider>
      </ConfirmProvider>
    </ToastProvider>
  )
}
