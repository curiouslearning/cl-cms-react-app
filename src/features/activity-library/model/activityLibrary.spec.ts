import type { TierSummary } from '@/shared/api'

import { KIND_LABELS, languageName, pickHref, readPick, requirementsText, requirementVersionsPath, sameNode, tierLabel } from './activityLibrary'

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

  it('words a requirements list in force, or none', () => {
    expect(requirementsText(null)).toBe('No requirements list in use.')
    expect(requirementsText({ source: 'admin', revision: 2, ruleCount: 4 })).toBe('Version 2, saved by an admin, 4 rules')
    expect(requirementsText({ source: 'package', revision: 1, ruleCount: 1 })).toBe('Version 1, from an uploaded ZIP, 1 rule')
    expect(requirementsText({ source: 'built-in', revision: null, ruleCount: 3 })).toBe('Built-in draft, 3 rules')
  })

  it('links a game’s or a book’s list to its versions on the requirements screens', () => {
    expect(requirementVersionsPath('word garden', null)).toBe('/inventory/requirements/word%20garden/versions')
    expect(requirementVersionsPath('wg', 'the fox')).toBe('/inventory/requirements/wg/versions?book=the%20fox')
  })
})
