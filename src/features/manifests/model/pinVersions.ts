import type { GameManifestEntry, InventoryItem, ItemKind } from '@/shared/api'

/**
 * The uploaded versions a part of a game may pin, newest first (research R2): the same kind and engine, the same book
 * for a book or a book game's language pack, and the manifest's language for a language pack. The API refuses a
 * version not stored yet, so readiness is not filtered here.
 */
export function versionsOfPart(
  items: readonly InventoryItem[],
  entry: Pick<GameManifestEntry, 'engine' | 'book'>,
  kind: ItemKind,
  langCode: string,
): InventoryItem[] {
  return items
    .filter(
      (i) =>
        i.kind === kind &&
        i.engineSlug === entry.engine &&
        (kind === 'engine' || i.bookSlug === entry.book) &&
        (kind !== 'lang' || i.langCode === langCode),
    )
    .sort((a, b) => b.version - a.version)
}
