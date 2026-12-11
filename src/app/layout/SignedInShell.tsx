import { useEffect } from 'react'

import { useCurrentUser } from '@/features/auth'
import { CurrentLanguageProvider } from '@/features/current-language'
import { ConfirmProvider } from '@/shared/ui/confirm'
import { ToastProvider } from '@/shared/ui/toaster'
import { UnsavedChangesProvider } from '@/shared/ui/unsaved-changes'

import { reloadPage } from '../pages/reload'
import { AppLayout } from './AppLayout'

/**
 * Everything a signed-in visit needs and a signed-out one doesn't (spec 004, T038): the header, side navigation,
 * delivery status, toasts, confirmations and the chosen language (spec 007). `routes.tsx` loads it on demand after the session check, so the
 * start-up bundle holds only the providers, guards, session check and the error and unavailable screens. Once it
 * renders, it prefetches the confirmation dialog and the person's sections while the browser is idle.
 */
export default function SignedInShell() {
  const { role } = useCurrentUser()
  // Once the shell is up, fetch the likely-next code while the browser is idle (T041). `prefetch` is loaded with
  // `import()`, as the sign-in page's Google hint loads it (spec 010): a static import here would make this chunk
  // import a lazily loaded one.
  useEffect(() => {
    void import('../prefetch').then((m) => m.prefetch(m.likelyNext(role))).catch(() => undefined)
  }, [role])
  return (
    <ToastProvider>
      <ConfirmProvider onReload={reloadPage}>
        {/* Spec 077 (US2): pages with unsaved edits register here; the sidebar and browser Back ask first. */}
        <UnsavedChangesProvider>
          <CurrentLanguageProvider>
            <AppLayout />
          </CurrentLanguageProvider>
        </UnsavedChangesProvider>
      </ConfirmProvider>
    </ToastProvider>
  )
}
