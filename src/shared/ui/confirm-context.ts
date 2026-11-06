import { createContext, useContext, type ReactNode } from 'react'

export interface ConfirmOptions {
  readonly title: ReactNode
  /** Body text; line breaks are preserved. */
  readonly description?: string
  readonly confirmLabel?: string
  readonly cancelLabel?: string
  /** Styles the confirm action as destructive. */
  readonly destructive?: boolean
}

/** Resolves `true` when the person confirms, `false` when they cancel or dismiss. */
export type Confirm = (options: ConfirmOptions) => Promise<boolean>

export const ConfirmContext = createContext<Confirm | null>(null)

export function useConfirm(): Confirm {
  const value = useContext(ConfirmContext)
  if (!value) throw new Error('useConfirm must be used inside <ConfirmProvider>')
  return value
}
