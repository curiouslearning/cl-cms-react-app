import { aLanguage } from '@/test/languages'
import { type InventoryItem, type ManifestEntry } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import {
  allCombos,
  applyLanguage,
  checklistRows,
  comboKey,
  emptyDraft,
  entryLabel,
  isProtected,
  isReadOnly,
  languageCombos,
  langVersions,
  moveItem,
  newEntry,
  removeAt,
  replaceAt,
  summaryStatus,
  validateDraft,
} from './manifestModel'

const inventory = async (): Promise<InventoryItem[]> => createMockApi({ signedInAs: 'user' }).api.content.inventory()
const entry = (e: Partial<ManifestEntry> & Pick<ManifestEntry, 'engineSlug' | 'langCode'>): ManifestEntry => ({
  ...newEntry({ engineSlug: e.engineSlug, bookSlug: e.bookSlug ?? null, langCode: e.langCode }),
  ...e,
})

describe('manifest model', () => {
  it('recognises the protected manifest and read-only access', () => {
    expect(isProtected({ type: 'other', name: 'all-development' })).toBe(true)
    expect(isProtected({ type: 'language', name: 'all-development' })).toBe(false)
    expect(isReadOnly(true, { type: 'other', name: 'study' })).toBe(false)
    expect(isReadOnly(false, { type: 'other', name: 'study' })).toBe(true)
    expect(isReadOnly(true, { type: 'other', name: 'all-development' })).toBe(true)
  })

  it('validates the name and the language', () => {
    expect(validateDraft(emptyDraft())).toBe('Name is required')
    expect(validateDraft({ ...emptyDraft(), name: 'x', type: 'language' })).toBe('Language manifests need a language code')
    expect(validateDraft({ ...emptyDraft(), name: 'x', type: 'language', langCode: 'en' })).toBeNull()
  })

  it('lists every language-pack combo for "other" manifests', async () => {
    const labels = allCombos(await inventory()).map((c) => c.label)
    expect(labels).toContain('Word Garden / the-fox / Swahili')
    expect(labels).toContain('Feed The Monster / Haitian Creole')
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('lists the engine/core combos of one language', async () => {
    expect(languageCombos(await inventory(), 'en').map((c) => `${c.key} = ${c.label}`)).toEqual([
      'feed-the-monster| = Feed The Monster',
      'sight-words| = Sight Words',
      'story-reader|lost-kite = Story Reader / The Lost Kite',
      'word-garden|big-tree = Word Garden / The Big Tree',
      'word-garden|the-fox = Word Garden / The Fox',
    ])
  })

  it('builds checklist rows with inclusion and orphan rows', async () => {
    const entries = [entry({ engineSlug: 'word-garden', bookSlug: 'the-fox', langCode: 'sw' }), entry({ engineSlug: 'retired-game', langCode: 'sw' })]
    const rows = checklistRows(entries, await inventory(), 'sw')
    expect(rows.map((r) => [r.label, r.entryIndex])).toEqual([
      ['Feed The Monster', -1],
      ['Word Garden / The Fox', 0],
      ['retired-game (not in inventory)', 1],
    ])
  })

  it('lists stored versions of a language pack newest first', async () => {
    expect(langVersions(await inventory(), { engineSlug: 'feed-the-monster', bookSlug: null, langCode: 'en' }).map((i) => i.version)).toEqual([2, 1])
  })

  it('applies a language: names from the Languages list, other-language entries dropped', () => {
    const draft = {
      ...emptyDraft(),
      type: 'language' as const,
      entries: [entry({ engineSlug: 'a', langCode: 'en' }), entry({ engineSlug: 'b', langCode: 'sw' })],
    }
    const languages = [aLanguage('sw', { displayName: 'Swahili', displayNameNative: 'Kiswahili' })]
    const { draft: next, dropped } = applyLanguage(draft, 'sw', languages)
    expect(next).toMatchObject({ langCode: 'sw', displayName: 'Swahili', displayNameNative: 'Kiswahili' })
    expect(next.entries.map((e) => e.engineSlug)).toEqual(['b'])
    expect(dropped.map((e) => e.engineSlug)).toEqual(['a'])
  })

  it('moves, removes and replaces list items immutably', () => {
    const list = ['a', 'b', 'c']
    expect(moveItem(list, 0, 1)).toEqual(['b', 'a', 'c'])
    expect(moveItem(list, 0, -1)).toEqual(['a', 'b', 'c'])
    expect(removeAt(list, 1)).toEqual(['a', 'c'])
    expect(replaceAt(list, 2, 'z')).toEqual(['a', 'b', 'z'])
    expect(list).toEqual(['a', 'b', 'c'])
  })

  it('labels entries and summarises status', () => {
    expect(entryLabel({ engineSlug: 'word-garden', bookSlug: 'the-fox', langCode: 'en' })).toBe('word-garden / the-fox / en')
    expect(comboKey('x', null)).toBe('x|')
    expect(summaryStatus({ brokenEntryCount: 0, devEntryCount: 0 })).toEqual({ kind: 'ok' })
    expect(summaryStatus({ brokenEntryCount: 1, devEntryCount: 2 })).toEqual({ kind: 'issues', broken: 1, dev: 2 })
  })
})
