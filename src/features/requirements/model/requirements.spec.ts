import type { InventoryItem, RequirementVersionSummary } from '@/shared/api'

import { describeOrigin, uploadedBooks, waitingVersion } from './requirements'

const version = (revision: number, source: RequirementVersionSummary['source'], active = false): RequirementVersionSummary => ({
  engineSlug: 'crwp',
  coreSlug: 'the-cat',
  revision,
  note: '',
  source,
  active,
  savedAt: '2026-11-18T09:07:00Z',
  savedBy: 'admin@curiouslearning.org',
  ruleCount: 1,
})

const core = (engineSlug: string, bookSlug: string, bookTitle: string | null): InventoryItem =>
  ({ kind: 'core', engineSlug, bookSlug, bookTitle }) as InventoryItem

describe('requirements model (POC, CLT-129)', () => {
  it('names the newest version from a ZIP that is newer than the active one as waiting', () => {
    expect(waitingVersion([version(3, 'package'), version(2, 'package'), version(1, 'admin', true)])?.revision).toBe(3)
    expect(waitingVersion([version(2, 'package'), version(1, 'package')])?.revision).toBe(2)
  })

  it('names no waiting version when the newest is active, or not from a ZIP', () => {
    expect(waitingVersion([version(2, 'package', true), version(1, 'package')])).toBeNull()
    expect(waitingVersion([version(2, 'admin'), version(1, 'admin', true)])).toBeNull()
    expect(waitingVersion([])).toBeNull()
  })

  it('says where a checked rule comes from', () => {
    expect(describeOrigin({ origin: 'engine', replaces: false })).toBe('Game')
    expect(describeOrigin({ origin: 'core', replaces: true })).toBe("Book: replaces the game's rule")
    expect(describeOrigin({ origin: 'core', replaces: false })).toBe('Book: added')
  })

  it('lists each uploaded book once, with its title, in slug order', () => {
    const items = [
      core('crwp', 'the-cat', 'The Cat'),
      core('crwp', 'my-family', null),
      core('crwp', 'the-cat', 'The Cat'),
      { kind: 'engine', engineSlug: 'crwp', bookSlug: null, bookTitle: null } as InventoryItem,
    ]
    expect(uploadedBooks(items)).toEqual([
      { engineSlug: 'crwp', slug: 'my-family', title: 'my-family' },
      { engineSlug: 'crwp', slug: 'the-cat', title: 'The Cat' },
    ])
  })
})
