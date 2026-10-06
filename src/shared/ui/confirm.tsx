import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Component, lazy, Suspense, useCallback, useRef, useState, type ComponentType, type ReactNode } from 'react'

import { Button } from './button'
import { ConfirmContext, type Confirm, type ConfirmOptions } from './confirm-context'

interface ConfirmDialogProps {
  readonly options: ConfirmOptions
  readonly onAnswer: (confirmed: boolean) => void
}

type LoadDialog = () => Promise<{ readonly default: ComponentType<ConfirmDialogProps> }>

// The dialog loads on the first confirmation, keeping MUI's modal code out of the start-up bundle (spec 004, T010).
const loadConfirmDialog: LoadDialog = () => import('./confirm-dialog')
const sharedDialog = lazy(loadConfirmDialog)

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

/**
 * Shown once the dialog's code couldn't be downloaded (T050). A failed dynamic import stays failed for that URL until
 * the page is reloaded, so the message asks for a reload rather than offering a retry that can't work. It stays until
 * dismissed: no time limit to read or act on it.
 */
function LoadFailedNotice({ onReload, onDismiss }: { readonly onReload: () => void; readonly onDismiss: () => void }) {
  return (
    <Box
      role="alert"
      sx={{
        position: 'fixed',
        bottom: 16,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 'snackbar',
        maxWidth: 'min(560px, calc(100vw - 32px))',
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'error.main',
        borderRadius: 1,
        boxShadow: 6,
        px: 2,
        py: 1.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      <Typography variant="body2" color="error">
        Part of the CMS couldn&apos;t be downloaded, so nothing was changed. A newer version may have been released, or
        your connection dropped. Reload the page to continue.
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {/* Called without arguments: a handler passed directly would receive the click event (QA, T054). */}
        <Button size="sm" onClick={() => onReload()}>
          Reload page
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onDismiss()}>
          Dismiss
        </Button>
      </Box>
    </Box>
  )
}

interface ConfirmProviderProps {
  readonly children: ReactNode
  /** Reloads the page (the app passes its `reloadPage`). */
  readonly onReload?: () => void
  /** For tests: how the dialog's code is loaded. */
  readonly loadDialog?: LoadDialog
}

/** Promise-based confirmation dialogs that replace `window.confirm` (FR-009). */
export function ConfirmProvider({ children, onReload = () => window.location.reload(), loadDialog }: ConfirmProviderProps) {
  const [request, setRequest] = useState<Request | null>(null)
  const [ConfirmDialog] = useState(() => (loadDialog ? lazy(loadDialog) : sharedDialog))
  const [loadFailed, setLoadFailed] = useState(false)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const settled = useRef(false)

  const confirm = useCallback<Confirm>(
    (options) => {
      // The dialog can't load until the page is reloaded: answer no at once (nothing changes) and say so again.
      if (loadFailed) {
        setNoticeOpen(true)
        return Promise.resolve(false)
      }
      return new Promise<boolean>((resolve) => {
        settled.current = false
        setRequest({ options, resolve })
      })
    },
    [loadFailed],
  )

  const answer = (confirmed: boolean) => {
    if (request && !settled.current) {
      settled.current = true
      request.resolve(confirmed)
    }
    setRequest(null)
  }

  const failed = () => {
    answer(false)
    setLoadFailed(true)
    setNoticeOpen(true)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request ? (
        <DialogLoadBoundary onError={failed}>
          <Suspense fallback={null}>
            <ConfirmDialog options={request.options} onAnswer={answer} />
          </Suspense>
        </DialogLoadBoundary>
      ) : null}
      {noticeOpen ? <LoadFailedNotice onReload={onReload} onDismiss={() => setNoticeOpen(false)} /> : null}
    </ConfirmContext.Provider>
  )
}
