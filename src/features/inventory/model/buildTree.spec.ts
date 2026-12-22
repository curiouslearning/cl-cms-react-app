import { type InventoryItem } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { buildTree, describeItem, gameTitle, languageName } from './buildTree'

/** A language pack of Word Garden's book The Fox, as the API lists it. */
const foxPack = (id: string, langCode: string, languageDisplayName: string, version: number): InventoryItem => ({
  id,
  kind: 'lang',
  engineSlug: 'word-garden',
  engineTitle: 'Word Garden',
  engineHasCoreLevel: true,
  bookSlug: 'the-fox',
  bookTitle: 'The Fox',
  langCode,
  languageDisplayName,
  version,
  size: 1,
  hasIcon: true,
  versionNotes: '',
  createdAt: '2026-12-22T00:00:00.000Z',
  pinnedBy: [],
})

async function seedInventory(): Promise<InventoryItem[]> {
  const { api } = createMockApi({ signedInAs: 'user' })
  return api.content.inventory()
}

describe('buildTree', () => {
  it('groups engines by title with a count label', async () => {
    const tree = buildTree(await seedInventory())
    expect(tree.map((e) => `${e.title} · ${e.slug} · ${e.countLabel}`)).toEqual([
      'Feed The Monster · feed-the-monster · 4 lang',
      'Sight Words · sight-words · 1 lang',
      'Story Reader · story-reader · 1 core',
      'Word Garden · word-garden · 2 core',
    ])
  })

  it('puts engine runtimes first, newest version first', async () => {
    const ftm = buildTree(await seedInventory()).find((e) => e.slug === 'feed-the-monster')
    expect(ftm?.engineItems.map((i) => i.version)).toEqual([2, 1])
    expect(ftm?.cores).toEqual([])
  })

  it('sorts cores by title and their language packs by language name', async () => {
    const wg = buildTree(await seedInventory()).find((e) => e.slug === 'word-garden')
    expect(wg?.cores.map((c) => c.title)).toEqual(['The Big Tree', 'The Fox'])
    const fox = wg?.cores.find((c) => c.slug === 'the-fox')
    expect(fox?.coreItems).toHaveLength(1)
    expect(fox?.langs.map(languageName)).toEqual(['English', 'Swahili'])
  })

  it('sorts engine-level language packs by name, then newest first', async () => {
    const ftm = buildTree(await seedInventory()).find((e) => e.slug === 'feed-the-monster')
    expect(ftm?.langs.map((i) => `${languageName(i)} v${i.version}`)).toEqual([
      'English v2',
      'English v1',
      'Haitian Creole v1',
      'Hindi v1',
      'Swahili v1',
    ])
  })

  it('counts each language once, whatever its number of versions, for an engine and for a core (Git Issue 150, US3)', async () => {
    const ftm = buildTree(await seedInventory()).find((e) => e.slug === 'feed-the-monster')
    expect(ftm?.langs).toHaveLength(5)
    expect(ftm?.countLabel).toBe('4 lang')
    const [engine] = buildTree([foxPack('a', 'en', 'English', 1), foxPack('b', 'en', 'English', 2), foxPack('c', 'sw', 'Swahili', 1)])
    expect(engine?.cores.map((c) => c.countLabel)).toEqual(['2 lang'])
  })

  it('returns an empty tree for an empty inventory', () => {
    expect(buildTree([])).toEqual([])
  })
})

describe('gameTitle (Git Issue 150, US6)', () => {
  it('names the engine for its runtimes and packs, and a book with its engine for the book\'s packs', () => {
    expect(gameTitle({ engineTitle: 'Feed The Monster', bookSlug: null, bookTitle: null })).toBe('Feed The Monster')
    expect(gameTitle({ engineTitle: 'Word Garden', bookSlug: 'the-fox', bookTitle: 'The Fox' })).toBe('The Fox (Word Garden)')
    expect(gameTitle({ engineTitle: 'Word Garden', bookSlug: 'the-fox', bookTitle: null })).toBe('the-fox (Word Garden)')
  })
})

describe('describeItem', () => {
  it('describes each kind of item', () => {
    const base = { id: 'x', version: 3, engineSlug: 'word-garden', bookSlug: null, langCode: null }
    expect(describeItem({ ...base, kind: 'engine' })).toBe('Engine runtime — word-garden (v3)')
    expect(describeItem({ ...base, kind: 'core', bookSlug: 'the-fox' })).toBe('Core pack — word-garden / the-fox (v3)')
    expect(describeItem({ ...base, kind: 'lang', bookSlug: 'the-fox', langCode: 'sw', languageDisplayName: 'Swahili' })).toBe(
      'Language pack — word-garden / the-fox / Swahili (v3)',
    )
    expect(describeItem({ ...base, kind: 'lang', langCode: 'sw' })).toBe('Language pack — word-garden / sw (v3)')
  })
})
