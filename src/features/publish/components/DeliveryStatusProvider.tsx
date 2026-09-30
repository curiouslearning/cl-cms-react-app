import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { errorMessage, useApi } from '@/shared/api'

import { overallState, pollInterval } from '../model/deliveryModel'
import { DeliveryContext, type DeliveryContextValue, type DeliveryState } from './delivery-context'

/** How long to wait before retrying after the status itself could not be fetched. */
export const ERROR_RETRY_MS = 10_000

/**
 * Polls the delivery status while mounted (the signed-in layout), faster while delivery is not current (FR-011),
 * and shares it between the banner and the Publish page.
 */
export function DeliveryStatusProvider({ children }: { readonly children: ReactNode }) {
  const api = useApi()
  const [state, setState] = useState<DeliveryState>({ status: 'loading' })
  const [generation, setGeneration] = useState(0)

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = async () => {
      try {
        const data = await api.publish.status()
        if (!active) return
        setState({ status: 'ready', data })
        timer = setTimeout(() => void tick(), pollInterval(overallState(data)))
      } catch (e) {
        if (!active) return
        setState({ status: 'error', message: errorMessage(e) })
        timer = setTimeout(() => void tick(), ERROR_RETRY_MS)
      }
    }
    void tick()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [api, generation])

  const refresh = useCallback(() => setGeneration((g) => g + 1), [])
  const value = useMemo<DeliveryContextValue>(() => ({ state, refresh }), [state, refresh])
  return <DeliveryContext.Provider value={value}>{children}</DeliveryContext.Provider>
}
