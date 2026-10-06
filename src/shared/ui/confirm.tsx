import { lazy, Suspense, useCallback, useRef, useState, type ReactNode } from 'react'

import { ConfirmContext, type Confirm, type ConfirmOptions } from './confirm-context'

// The dialog loads on the first confirmation, keeping MUI's modal code out of the start-up bundle (spec 004, T010).
const ConfirmDialog = lazy(() => import('./confirm-dialog'))

interface Request {
  readonly options: ConfirmOptions
  readonly resolve: (confirmed: boolean) => void
}

/** Promise-based confirmation dialogs that replace `window.confirm` (FR-009). */
export function ConfirmProvider({ children }: { readonly children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null)
  const settled = useRef(false)

  const confirm = useCallback<Confirm>(
    (options) =>
      new Promise<boolean>((resolve) => {
        settled.current = false
        setRequest({ options, resolve })
      }),
    [],
  )

  const answer = (confirmed: boolean) => {
    if (request && !settled.current) {
      settled.current = true
      request.resolve(confirmed)
    }
    setRequest(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request ? (
        <Suspense fallback={null}>
          <ConfirmDialog options={request.options} onAnswer={answer} />
        </Suspense>
      ) : null}
    </ConfirmContext.Provider>
  )
}
