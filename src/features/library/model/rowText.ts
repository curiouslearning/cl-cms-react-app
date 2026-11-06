import type { LibraryAssetSummary } from '@/shared/api'

/** Whether a row has a second line: a gloss, a pronunciation, or both. */
export function hasSecondLine(asset: Pick<LibraryAssetSummary, 'gloss' | 'pronunciation'>): boolean {
  return Boolean(asset.gloss) || Boolean(asset.pronunciation)
}
