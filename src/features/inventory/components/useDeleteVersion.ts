import { useRef } from 'react'

import { ApiError, errorMessage, useApi, type DeleteVersionResult, type InventoryItem } from '@/shared/api'
import { useConfirm } from '@/shared/ui/confirm-context'
import { useToast } from '@/shared/ui/toast-context'

import { describeItem } from '../model/buildTree'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * The names of the manifests a 409 `VERSION_IS_PINNED` lists in `details.manifests` (Git Issue 123); empty when it
 * lists none the client can read.
 */
function pinningNames(details: unknown): string[] {
  const manifests = isRecord(details) ? details['manifests'] : undefined
  if (!Array.isArray(manifests)) return []
  return manifests.flatMap((m: unknown) => (isRecord(m) && typeof m['name'] === 'string' ? [m['name']] : []))
}

/** Why a pinned version can't be deleted and what to do, naming the manifests (Git Issue 123, US6). */
function pinnedMessage(name: string, details: unknown): string {
  const names = pinningNames(details)
  if (names.length === 0) return `${name} can't be deleted: a manifest pins it. Move its pin on Manifests first.`
  if (names.length === 1) return `${name} can't be deleted: the manifest ${names[0] ?? ''} pins it. Move its pin on Manifests first.`
  const list = `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`
  return `${name} can't be deleted: the manifests ${list} pin it. Move their pins on Manifests first.`
}

/**
 * "Delete this version" (spec 023, US4): confirm, delete; when the live revision uses the version (409
 * `VERSION_IS_LIVE`), explain and offer "Delete anyway" (`force`), then say to publish again. A version a manifest pins (409 `VERSION_IS_PINNED`, Git Issue 123) can't be deleted at
 * all, `force` included: the toast names the manifests. Calls `onDeleted` with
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
      toast.show(e instanceof ApiError && e.code === 'VERSION_IS_PINNED' ? pinnedMessage(name, e.details) : errorMessage(e), 'error')
    } finally {
      running.current = false
    }
  }
}
