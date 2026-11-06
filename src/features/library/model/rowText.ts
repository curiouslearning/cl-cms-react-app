import type { LibraryAssetSummary } from '@/shared/api'

/** The second line of a row: "gloss · /pronunciation/", whichever the item has. */
export function secondLine(asset: Pick<LibraryAssetSummary, 'gloss' | 'pronunciation'>): string | null {
  const parts = [asset.gloss ? `“${asset.gloss}”` : null, asset.pronunciation ? `/${asset.pronunciation}/` : null].filter((p) => p !== null)
  return parts.length > 0 ? parts.join(' · ') : null
}
