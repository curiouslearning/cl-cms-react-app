import { useRef } from 'react'

import { ApiError, errorMessage, useApi, type DeleteVersionResult, type InventoryItem } from '@/shared/api'
import { useConfirm } from '@/shared/ui/confirm-context'
import { useToast } from '@/shared/ui/toast-context'

import { describeItem } from '../model/buildTree'

/**
 * "Delete this version" (spec 023, US4): confirm, delete; when the live revision uses the version (409
 * `VERSION_IS_LIVE`), explain and offer "Delete anyway" (`force`), then say to publish again. Calls `onDeleted` with
 * the deleted version, so the page drops it in place and the newest-version mark moves (T013).
 */
export function useDeleteVersion(onDeleted: (item: InventoryItem) => void) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  // One delete at a time: a second click while one runs does nothing.
  const running = useRef(false)

  const deleteOne = async (item: InventoryItem, name: string): Promise<DeleteVersionResult | null> => {
    try {
      return await api.content.deleteVersion(item.id)
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'VERSION_IS_LIVE')) throw e
      const anyway = await confirm({
        title: `${name} is live`,
        description: `${e.message}\n\nApp users get this version until the next Publish. If you delete it anyway, publish again afterwards so they stop using it.`,
        confirmLabel: 'Delete anyway',
        destructive: true,
      })
      return anyway ? api.content.deleteVersion(item.id, { force: true }) : null
    }
  }

  return async (item: InventoryItem, label: string) => {
    if (running.current) return
    running.current = true
    const name = `${label} v${String(item.version)}`
    try {
      const ok = await confirm({
        title: `Delete ${name}?`,
        description: `${describeItem(item)}\n\nThis deletes the version and its files. It cannot be undone.`,
        confirmLabel: 'Delete',
        destructive: true,
      })
      if (!ok) return
      const result = await deleteOne(item, name)
      if (!result) return
      toast.show(result.kind === 'deleted-live' ? result.message : 'Version deleted')
      onDeleted(item)
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    } finally {
      running.current = false
    }
  }
}
