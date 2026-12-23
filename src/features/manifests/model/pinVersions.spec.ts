import type { InventoryItem } from '@/shared/api'

import { versionsOfPart } from './pinVersions'

const item = (id: string, kind: InventoryItem['kind'], version: number, bookSlug: string | null, langCode: string | null, engineSlug = 'wg'): InventoryItem => ({
  id,
  kind,
  engineSlug,
  engineTitle: engineSlug,
  engineHasCoreLevel: bookSlug !== null,
  bookSlug,
  bookTitle: bookSlug,
  langCode,
  languageDisplayName: langCode,
  version,
  size: 1,
  hasIcon: true,
  versionNotes: '',
  createdAt: '2026-12-01T00:00:00.000Z',
  pinnedBy: [],
})

const ITEMS = [
  item('e1', 'engine', 1, null, null),
  item('e2', 'engine', 2, null, null),
  item('x1', 'engine', 5, null, null, 'other'),
  item('c1', 'core', 1, 'fox', null),
  item('c9', 'core', 3, 'tree', null),
  item('l1', 'lang', 1, 'fox', 'sw'),
  item('l2', 'lang', 2, 'fox', 'sw'),
  item('l3', 'lang', 3, 'fox', 'en'),
  item('l4', 'lang', 4, 'tree', 'sw'),
]

describe('the versions a part may pin (Git Issue 123, FR-005)', () => {
  it("offers the engine's versions, newest first, and no other engine's", () => {
    expect(versionsOfPart(ITEMS, { engine: 'wg', book: 'fox' }, 'engine', 'sw').map((i) => i.id)).toEqual(['e2', 'e1'])
  })

  it("offers the book's own versions only", () => {
    expect(versionsOfPart(ITEMS, { engine: 'wg', book: 'fox' }, 'core', 'sw').map((i) => i.id)).toEqual(['c1'])
  })

  it("offers the language packs of the book and the manifest's language only", () => {
    expect(versionsOfPart(ITEMS, { engine: 'wg', book: 'fox' }, 'lang', 'sw').map((i) => i.id)).toEqual(['l2', 'l1'])
  })
})
