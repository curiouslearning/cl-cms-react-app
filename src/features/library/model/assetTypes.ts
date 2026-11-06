import type { AssetType } from '@/shared/api'

export type AssetTabId = 'letters' | 'phonemes' | 'syllables' | 'words' | 'sentences'

export interface AssetTab {
  readonly id: AssetTabId
  /** The tab's name, as in the design. */
  readonly label: string
  readonly type: AssetType
  /** The first column's heading and the dialog titles ("Add a word"). */
  readonly noun: string
  /** For "No <plural> in Swahili yet". */
  readonly plural: string
}

/** The library's tabs, in order (spec 016, FR-002). */
export const ASSET_TABS: readonly AssetTab[] = [
  { id: 'letters', label: 'Letters & sounds', type: 'grapheme', noun: 'Letter', plural: 'letters' },
  { id: 'phonemes', label: 'Phonemes', type: 'phoneme', noun: 'Phoneme', plural: 'phonemes' },
  { id: 'syllables', label: 'Syllables', type: 'syllable', noun: 'Syllable', plural: 'syllables' },
  { id: 'words', label: 'Words', type: 'word', noun: 'Word', plural: 'words' },
  { id: 'sentences', label: 'Sentences', type: 'sentence', noun: 'Sentence', plural: 'sentences' },
]

export const DEFAULT_TAB: AssetTabId = 'letters'

export function tabOf(id: AssetTabId): AssetTab {
  return ASSET_TABS.find((t) => t.id === id) ?? ASSET_TABS[0] ?? { id: 'letters', label: 'Letters & sounds', type: 'grapheme', noun: 'Letter', plural: 'letters' }
}

/** The tab that lists an asset type. */
export function tabForType(type: AssetType): AssetTab {
  return ASSET_TABS.find((t) => t.type === type) ?? tabOf(DEFAULT_TAB)
}

/** The singular noun of a type ("Letter" for a grapheme). */
export function nounOf(type: AssetType): string {
  return tabForType(type).noun
}

/** Whether writes to this type can carry an audio file of their own (letters and phonemes keep theirs on sounds). */
export function hasOwnAudio(type: AssetType): boolean {
  return type === 'word' || type === 'syllable' || type === 'sentence'
}
