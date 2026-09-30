import { errorMessage, useApi } from '@/shared/api'
import { useToast } from '@/shared/ui/toast-context'

import { useDelivery } from './delivery-context'

/** Starting a reconciliation or a publish; both run in the background, so the status is refreshed right after. */
export function useDeliveryActions() {
  const api = useApi()
  const toast = useToast()
  const { refresh } = useDelivery()

  const rebuild = async (): Promise<boolean> => {
    try {
      await api.publish.rebuild()
      toast.show('Fresh full reconciliation requested')
      refresh()
      return true
    } catch (e) {
      toast.show(`Rebuild failed to start: ${errorMessage(e)}`, 'error')
      return false
    }
  }

  const publish = async (): Promise<boolean> => {
    try {
      await api.publish.publish()
      toast.show('Publish started — running in background')
      refresh()
      return true
    } catch (e) {
      toast.show(`Publish failed to start: ${errorMessage(e)}`, 'error')
      return false
    }
  }

  return { rebuild, publish }
}
