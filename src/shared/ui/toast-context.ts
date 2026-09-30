import { createContext, useContext } from 'react'

export type ToastTone = 'info' | 'error'

export interface ToastApi {
  /** Shows a transient message, announced politely to assistive technology. */
  readonly show: (message: string, tone?: ToastTone) => void
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast must be used inside <ToastProvider>')
  return value
}
