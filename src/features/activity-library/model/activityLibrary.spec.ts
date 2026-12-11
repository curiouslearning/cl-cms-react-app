import type { TierSummary } from '@/shared/api'

import { KIND_LABELS, languageName, pickHref, readPick, sameNode, tierLabel } from './activityLibrary'

const version = { id: 'i', version: 3, versionNotes: '', size: 1, packBytes: null, fileCount: null, hasIcon: false, uploadedBy: null, createdAt: '' }
const params = (query: string) => new URLSearchParams(query)

describe('activity library rules (Git Issue #46)', () => {
  it('reads the pick from the address: nothing, an engine, a book, a game’s language or a book’s language', () => {
    expect(readPick(params(''))).toEqual({ kind: 'none' })
    expect(readPick(params('language=sw'))).toEqual({ kind: 'none' })
    expect(readPick(params('engine=wg'))).toEqual({ kind: 'engine', engine: 'wg' })
    expect(readPick(params('engine=wg&book=fox'))).toEqual({ kind: 'book', engine: 'wg', book: 'fox' })
    expect(readPick(params('engine=ftm&language=sw'))).toEqual({ kind: 'language', engine: 'ftm', book: null, language: 'sw' })
    expect(readPick(params('engine=wg&book=fox&language=sw'))).toEqual({ kind: 'language', engine: 'wg', book: 'fox', language: 'sw' })
  })

  it('writes a pick back as the same address, encoded', () => {
    for (const query of ['', '?engine=wg', '?engine=wg&book=fox', '?engine=ftm&language=sw', '?engine=wg&book=fox&language=sw']) {
      expect(pickHref(readPick(params(query)))).toBe(`/activity-library${query}`)
    }
    expect(pickHref({ kind: 'engine', engine: 'a b' })).toBe('/activity-library?engine=a+b')
  })

  it('tells whether a pick is a given node', () => {
    expect(sameNode({ kind: 'engine', engine: 'wg' }, { kind: 'engine', engine: 'wg' })).toBe(true)
    expect(sameNode({ kind: 'book', engine: 'wg', book: 'fox' }, { kind: 'engine', engine: 'wg' })).toBe(false)
    expect(sameNode({ kind: 'language', engine: 'wg', book: 'fox', language: 'sw' }, { kind: 'language', engine: 'wg', book: null, language: 'sw' })).toBe(false)
  })

  it('words a tier’s versions, a kind and a language', () => {
    const none: TierSummary = { count: 0, newest: null }
    expect(tierLabel(none)).toBe('No versions')
    expect(tierLabel({ count: 1, newest: version })).toBe('v3 · 1 version')
    expect(tierLabel({ count: 3, newest: version })).toBe('v3 · 3 versions')
    expect(KIND_LABELS).toEqual({ game: 'Game', 'book-player': 'Book player' })
    expect(languageName('sw', 'Swahili')).toBe('Swahili (sw)')
    expect(languageName('xx', null)).toBe('xx')
  })
})
