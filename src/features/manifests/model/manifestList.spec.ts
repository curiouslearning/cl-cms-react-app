import type { GameManifestSummary } from '@/shared/api'

import { groupManifests } from './manifestList'

const summary = (id: string, purpose: GameManifestSummary['purpose'], langCode = 'sw'): GameManifestSummary => ({
  id,
  purpose,
  state: 'production',
  langCode,
  name: id,
  description: '',
  version: 1,
  entryCount: 0,
  visibleCount: 0,
  problemCount: 0,
  createdAt: '2026-12-19T00:00:00.000Z',
  createdBy: 'system',
  updatedAt: '2026-12-19T00:00:00.000Z',
  updatedBy: 'system',
})

describe('groupManifests (Git Issue 116, US1)', () => {
  it('puts the language manifests first and the others after, each in the API order', () => {
    const list = [summary('en', 'language', 'en'), summary('en-study', 'study', 'en'), summary('sw', 'language'), summary('sw-pilot', 'pilot'), summary('sw-x', 'other')]
    expect(groupManifests(list).map((g) => [g.label, g.items.map((m) => m.id)])).toEqual([
      ['Language manifests', ['en', 'sw']],
      ['Other manifests', ['en-study', 'sw-pilot', 'sw-x']],
    ])
  })

  it('leaves an empty group out', () => {
    expect(groupManifests([summary('sw', 'language')]).map((g) => g.label)).toEqual(['Language manifests'])
    expect(groupManifests([])).toEqual([])
  })
})
