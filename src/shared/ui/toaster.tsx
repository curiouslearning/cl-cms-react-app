import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { ToastContext, type ToastApi, type ToastTone } from './toast-context'

/** How long a toast stays visible; matches the old admin page. */
export const TOAST_MS = 2600

interface Toast {
  readonly id: number
  readonly message: string
  readonly tone: ToastTone
}

export function ToastProvider({ children }: { readonly children: ReactNode }) {
  const [toasts, setToasts] = useState<readonly Toast[]>([])
  const nextId = useRef(0)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  const show = useCallback((message: string, tone: ToastTone = 'info') => {
    nextId.current += 1
    const id = nextId.current
    setToasts((current) => [...current, { id, message, tone }])
    const timer = setTimeout(() => {
      timers.current.delete(timer)
      setToasts((current) => current.filter((t) => t.id !== id))
    }, TOAST_MS)
    timers.current.add(timer)
  }, [])

  const api = useMemo<ToastApi>(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/*
        One polite live region (WCAG 4.1.3). MUI's Snackbar would announce each toast as role="alert" (assertive), so
        the toasts are plain MUI surfaces inside this region instead (spec 004, clarifications).
      */}
      <Stack
        role="status"
        aria-live="polite"
        sx={{
          pointerEvents: 'none',
          position: 'fixed',
          bottom: 20,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 'snackbar',
          alignItems: 'center',
          gap: 1,
        }}
      >
        {toasts.map((toast) => (
          <Paper
            key={toast.id}
            component="p"
            elevation={6}
            data-tone={toast.tone}
            sx={{
              m: 0,
              px: 2,
              py: 1,
              typography: 'body2',
              border: 1,
              borderColor: toast.tone === 'error' ? 'error.main' : 'divider',
              color: toast.tone === 'error' ? 'error.main' : 'text.primary',
            }}
          >
            {toast.message}
          </Paper>
        ))}
      </Stack>
    </ToastContext.Provider>
  )
}
