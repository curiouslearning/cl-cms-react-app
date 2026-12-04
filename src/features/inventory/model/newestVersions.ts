import type { InventoryItem } from '@/shared/api'

type SlotItem = Pick<InventoryItem, 'id' | 'kind' | 'engineSlug' | 'bookSlug' | 'langCode' | 'version'>

/** A pack slot (spec 023, D1): the engine runtime of an engine, a book's core pack, or a language pack in one language. */
const slotKey = (item: SlotItem) => [item.kind, item.engineSlug, item.bookSlug ?? '', item.langCode ?? ''].join('|')

const newer = (a: SlotItem, b: SlotItem) => a.version > b.version || (a.version === b.version && a.id > b.id)

/**
 * The version of each slot that the next Publish uses (spec 023, research R1): the API's `pickLiveVersion` rule, the
 * highest version, and on equal versions the greater item id.
 */
export function newestVersionIds(items: readonly SlotItem[]): ReadonlySet<string> {
  const newest = new Map<string, SlotItem>()
  for (const item of items) {
    const key = slotKey(item)
    const best = newest.get(key)
    if (!best || newer(item, best)) newest.set(key, item)
  }
  return new Set([...newest.values()].map((item) => item.id))
}
