import type { LanguageAppAssetCheck, LanguageAssetRule, LanguageAssets } from '@/shared/api'

import { deliveredAssets } from './deliveredAssets'

const rule = (over: Partial<LanguageAssetRule>): LanguageAssetRule => ({
  key: 'r',
  label: 'Words with audio',
  assetType: 'word',
  needed: 10,
  matching: 10,
  passing: 10,
  short: 0,
  status: 'complete',
  note: null,
  failing: [],
  ...over,
})

const app = (appId: string, rules: readonly LanguageAssetRule[]): LanguageAppAssetCheck => ({ appId, engine: 'e', book: null, title: appId, status: 'complete', message: null, rules })

const ASSETS: LanguageAssets = {
  langCode: 'sw',
  published: true,
  assets: [
    { key: 'sw.grapheme.a', type: 'grapheme', size: 10 },
    { key: 'sw.grapheme.b', type: 'grapheme', size: 10 },
    { key: 'sw.word.paka', type: 'word', size: null },
    { key: 'sw.sentence.1', type: 'sentence', size: 0 },
  ],
  estimate: { bytes: 20, unknownSizes: 1, note: 'Library assets only.' },
  apps: [
    app('wg::sw', [rule({ short: 0 }), rule({ key: 's', label: 'Sentences', assetType: 'sentence', needed: 5, matching: 3, passing: 3, short: 2, status: 'blocking' })]),
    app('other::sw', [rule({ short: 4 })]),
  ],
}

describe('deliveredAssets (Git Issue 116, US4)', () => {
  it('counts the asset set by type, in the library order, leaving out the types it has none of', () => {
    expect(deliveredAssets(ASSETS, []).counts).toEqual([
      { type: 'grapheme', label: 'Letters', count: 2 },
      { type: 'word', label: 'Words', count: 1 },
      { type: 'sentence', label: 'Sentences', count: 1 },
    ])
  })

  it("lists the short rules of the manifest's own games only, and counts its games the answer does not check", () => {
    const result = deliveredAssets(ASSETS, [
      { appId: 'wg::sw', title: 'Word Garden', enabled: true },
      { appId: 'fox:the-fox::sw', title: 'Mbweha', enabled: true },
    ])
    expect(result.missing).toEqual([{ game: 'Word Garden', rule: 'Sentences', type: 'sentence', short: 2, matching: 3, needed: 5 }])
    expect(result).toMatchObject({ checked: 1, unchecked: 1 })
  })

  it("matches the mock's English answer: each of its four games that ship is checked by its app id, and the one with a problem is not", () => {
    const english: LanguageAssets = {
      ...ASSETS,
      langCode: 'en',
      apps: ['feed-the-monster::en', 'word-garden:big-tree::en', 'word-garden:the-fox::en', 'story-reader:lost-kite::en'].map((id) => app(id, [])),
    }
    const entries = ['feed-the-monster', 'sight-words', 'word-garden:big-tree', 'word-garden:the-fox', 'story-reader:lost-kite'].map((key) => ({
      appId: `${key}::en`,
      title: key,
      enabled: true,
    }))
    expect(deliveredAssets(english, entries)).toMatchObject({ checked: 4, unchecked: 1, missing: [] })
  })

  it("counts a switched-off game as not checked, even when the language's app list checks it", () => {
    const result = deliveredAssets(ASSETS, [
      { appId: 'wg::sw', title: 'Word Garden', enabled: false },
      { appId: 'other::sw', title: 'Other', enabled: true },
    ])
    expect(result.missing).toEqual([{ game: 'Other', rule: 'Words with audio', type: 'word', short: 4, matching: 10, needed: 10 }])
    expect(result).toMatchObject({ checked: 1, unchecked: 1 })
  })
})
