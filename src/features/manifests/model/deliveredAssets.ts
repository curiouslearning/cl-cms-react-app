import type { GameManifestEntry, LanguageAssets, RequirementAssetType } from '@/shared/api'

/** The library's asset types in its own order, in words. */
const TYPES: readonly (readonly [RequirementAssetType, string])[] = [
  ['grapheme', 'Letters'],
  ['phoneme', 'Sounds'],
  ['syllable', 'Syllables'],
  ['word', 'Words'],
  ['sentence', 'Sentences'],
]

/** An asset type in words, for the "What is missing" lines (lower case). */
export function assetTypeText(type: RequirementAssetType): string {
  return (TYPES.find(([t]) => t === type)?.[1] ?? type).toLowerCase()
}

export interface DeliveredAssets {
  /** The asset set's items by type; a type with none is left out. */
  readonly counts: readonly { readonly type: RequirementAssetType; readonly label: string; readonly count: number }[]
  /** Each short rule of a game of this manifest that the answer checks. */
  readonly missing: readonly {
    readonly game: string
    readonly rule: string
    readonly type: RequirementAssetType
    readonly short: number
    readonly matching: number
    readonly needed: number
  }[]
  /** The manifest's games the answer checks: switched on and among the games the language ships, matched by `appId`. */
  readonly checked: number
  /** The manifest's games the answer does not check (switched off, or not among the games the language ships). */
  readonly unchecked: number
}

/**
 * Git Issue 116 (US4): "Language library assets delivered", from what the API gives today. The asset set is the
 * language's (what its visible apps' rules match and its live content points at), so the counts are per language; what is missing is worked out from the checks of this
 * manifest's own games that are switched on, matched by `appId`. No download size: the API gives none for a manifest.
 */
export function deliveredAssets(assets: LanguageAssets, entries: readonly Pick<GameManifestEntry, 'appId' | 'title' | 'enabled'>[]): DeliveredAssets {
  const counts = TYPES.map(([type, label]) => ({ type, label, count: assets.assets.filter((a) => a.type === type).length })).filter((c) => c.count > 0)
  let checked = 0
  let unchecked = 0
  const missing: DeliveredAssets['missing'][number][] = []
  for (const entry of entries) {
    // A switched-off game ships nothing, so its check, if the language's app list has one, is not this manifest's.
    const app = entry.enabled ? assets.apps.find((a) => a.appId === entry.appId) : undefined
    if (!app) {
      unchecked += 1
      continue
    }
    checked += 1
    for (const rule of app.rules) {
      if (rule.short > 0) missing.push({ game: entry.title, rule: rule.label, type: rule.assetType, short: rule.short, matching: rule.matching, needed: rule.needed })
    }
  }
  return { counts, missing, checked, unchecked }
}
