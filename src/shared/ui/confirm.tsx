import { useCallback, useRef, useState, type ReactNode } from 'react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './alert-dialog'
import { ConfirmContext, type Confirm, type ConfirmOptions } from './confirm-context'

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

  const finish = (confirmed: boolean) => {
    if (request && !settled.current) {
      settled.current = true
      request.resolve(confirmed)
    }
    setRequest(null)
  }

  const options = request?.options
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AlertDialog open={request !== null} onOpenChange={(open) => !open && finish(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{options?.title}</AlertDialogTitle>
            <AlertDialogDescription className={options?.description ? undefined : 'sr-only'}>
              {options?.description ?? options?.title}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => finish(false)}>{options?.cancelLabel ?? 'Cancel'}</AlertDialogCancel>
            <AlertDialogAction destructive={options?.destructive ?? false} onClick={() => finish(true)}>
              {options?.confirmLabel ?? 'Confirm'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfirmContext.Provider>
  )
}
