import type { AssetType } from '../types'
import type { MockDb } from './db'

/** `kitabu` for "Kitabu", `a-b` for "a b"; text with no letters or digits falls back to its code points. */
function slugOf(text: string): string {
  const slug = text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return slug || [...text].map((c) => (c.codePointAt(0) ?? 0).toString(16)).join('-') || 'item'
}

/**
 * The library key of an asset, `<language>.<type>.<slug>` (contract §1). Given the first time the asset is seen and never
 * changed afterwards, so editing the text keeps the key; a slug another asset of the language already holds gets `-2`,
 * `-3` and so on.
 */
export function assetKey(db: MockDb, type: AssetType, id: string, languageCode: string, text: string): string {
  const stored = db.assetKeys[`${type}:${id}`]
  if (stored) return stored
  const base = `${languageCode}.${type}.${slugOf(text)}`
  const taken = new Set(Object.values(db.assetKeys))
  let key = base
  for (let n = 2; taken.has(key); n += 1) key = `${base}-${String(n)}`
  db.assetKeys[`${type}:${id}`] = key
  return key
}
