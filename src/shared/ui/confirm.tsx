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
  // The dialog is opened from code, not from a Radix trigger, so Radix can't return focus on its own. Remember what
  // had focus (usually the button that asked) and put focus back there when the dialog closes (WCAG 2.4.3).
  const opener = useRef<HTMLElement | null>(null)

  const confirm = useCallback<Confirm>(
    (options) =>
      new Promise<boolean>((resolve) => {
        settled.current = false
        opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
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
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            const target = opener.current
            opener.current = null
            // If the opener is gone (e.g. its row was deleted), Radix's default applies.
            if (target?.isConnected) {
              event.preventDefault()
              target.focus()
            }
          }}
        >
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
