import type { InventoryItem } from '@/shared/api'

import { newestVersionIds } from './newestVersions'

type Slot = Pick<InventoryItem, 'id' | 'kind' | 'engineSlug' | 'bookSlug' | 'langCode' | 'version'>

const v = (id: string, version: number, slot: Partial<Slot> = {}): Slot => ({
  id,
  kind: 'lang',
  engineSlug: 'ftm',
  bookSlug: null,
  langCode: 'en',
  version,
  ...slot,
})

describe('newestVersionIds (spec 023, US2, D1)', () => {
  it('picks the highest version of a slot', () => {
    expect([...newestVersionIds([v('a', 1), v('b', 3), v('c', 2)])]).toEqual(['b'])
  })

  it('marks the only version of a slot', () => {
    expect([...newestVersionIds([v('a', 1)])]).toEqual(['a'])
  })

  it('breaks a tie on the version number by the greater id, as pickLiveVersion does', () => {
    expect([...newestVersionIds([v('x2', 4), v('x9', 4), v('x5', 4)])]).toEqual(['x9'])
  })

  it('keeps slots apart by kind, engine, book and language', () => {
    const ids = newestVersionIds([
      v('en1', 1),
      v('sw1', 1, { langCode: 'sw' }),
      v('other-engine', 1, { engineSlug: 'wg' }),
      v('fox', 1, { engineSlug: 'wg', bookSlug: 'the-fox' }),
      v('tree', 1, { engineSlug: 'wg', bookSlug: 'big-tree' }),
      v('core', 1, { kind: 'core', engineSlug: 'wg', bookSlug: 'the-fox', langCode: null }),
      v('engine', 1, { kind: 'engine', langCode: null }),
    ])
    expect([...ids].sort()).toEqual(['core', 'en1', 'engine', 'fox', 'other-engine', 'sw1', 'tree'])
  })

  it('is empty for no items', () => {
    expect(newestVersionIds([]).size).toBe(0)
  })
})
