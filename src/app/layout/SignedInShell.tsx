import { ConfirmProvider } from '@/shared/ui/confirm'
import { ToastProvider } from '@/shared/ui/toaster'

import { AppLayout } from './AppLayout'

/**
 * Everything a signed-in visit needs and a signed-out one doesn't (spec 004, T038): the header, side navigation,
 * delivery status, toasts and confirmations. `routes.tsx` loads it on demand after the session check, so the
 * start-up bundle holds only the providers, guards, session check and the error and unavailable screens.
 */
export default function SignedInShell() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <AppLayout />
      </ConfirmProvider>
    </ToastProvider>
  )
}
