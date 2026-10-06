import { Component, lazy, Suspense, useCallback, useContext, useRef, useState, type ComponentType, type ReactNode } from 'react'

import { ConfirmContext, type Confirm, type ConfirmOptions } from './confirm-context'
import { ToastContext } from './toast-context'

interface ConfirmDialogProps {
  readonly options: ConfirmOptions
  readonly onAnswer: (confirmed: boolean) => void
}

type LoadDialog = () => Promise<{ readonly default: ComponentType<ConfirmDialogProps> }>

// The dialog loads on the first confirmation, keeping MUI's modal code out of the start-up bundle (spec 004, T010).
const loadConfirmDialog: LoadDialog = () => import('./confirm-dialog')
/** Shared while it works, so the dialog downloads once per page load. */
let sharedDialog = lazy(loadConfirmDialog)

const LOAD_FAILED = "Couldn't open the confirmation, so nothing was changed. Check your connection and try again."

interface Request {
  readonly options: ConfirmOptions
  readonly resolve: (confirmed: boolean) => void
}

/**
 * Catches a confirmation dialog whose code failed to download (QA MUI-6, T034). Without it the failure would unmount
 * the whole app: the provider sits above the router and its error screens.
 */
class DialogLoadBoundary extends Component<{ readonly onError: () => void; readonly children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override componentDidCatch() {
    this.props.onError()
  }

  override render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Promise-based confirmation dialogs that replace `window.confirm` (FR-009). */
export function ConfirmProvider({ children, loadDialog = loadConfirmDialog }: { readonly children: ReactNode; readonly loadDialog?: LoadDialog }) {
  const toast = useContext(ToastContext)
  const [request, setRequest] = useState<Request | null>(null)
  // A rejected lazy component stays rejected, so a failed load gets a fresh one: the next confirmation retries.
  const [ConfirmDialog, setConfirmDialog] = useState(() => (loadDialog === loadConfirmDialog ? sharedDialog : lazy(loadDialog)))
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

  const loadFailed = () => {
    answer(false)
    const fresh = lazy(loadDialog)
    if (loadDialog === loadConfirmDialog) sharedDialog = fresh
    setConfirmDialog(() => fresh)
    toast?.show(LOAD_FAILED, 'error')
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request ? (
        <DialogLoadBoundary onError={loadFailed}>
          <Suspense fallback={null}>
            <ConfirmDialog options={request.options} onAnswer={answer} />
          </Suspense>
        </DialogLoadBoundary>
      ) : null}
    </ConfirmContext.Provider>
  )
}
