import { createContext, useContext } from 'react'

import type { DeliveryStatus } from '@/shared/api'

export type DeliveryState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | { readonly status: 'ready'; readonly data: DeliveryStatus }

export interface DeliveryContextValue {
  readonly state: DeliveryState
  /** Fetches the status now and restarts polling. */
  readonly refresh: () => void
}

export const DeliveryContext = createContext<DeliveryContextValue | null>(null)

export function useDelivery(): DeliveryContextValue {
  const value = useContext(DeliveryContext)
  if (!value) throw new Error('useDelivery must be used inside <DeliveryStatusProvider>')
  return value
}
