import type { TierSummary } from '@/shared/api'

import {
  appProblemText,
  CHECK_STATUS,
  checkFromRequirements,
  failureText,
  KIND_LABELS,
  languageAssetsPath,
  languageName,
  pickHref,
  readPick,
  requirementsText,
  requirementVersionsPath,
  sameNode,
  tierLabel,
} from './activityLibrary'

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

  it('links a language to its asset set on the Language assets screen, with the game and book it came from (Git Issue #75)', () => {
    expect(languageAssetsPath('sw', 'feed-the-monster', null)).toBe('/inventory/requirements/language-assets?language=sw&engine=feed-the-monster')
    expect(languageAssetsPath('pt br', 'word garden', 'the fox')).toBe(
      '/inventory/requirements/language-assets?language=pt+br&engine=word+garden&book=the+fox',
    )
  })

  it('words an app’s problems, an unknown one included', () => {
    expect(appProblemText({ code: 'missing-runtime', missing: 'engine-pack' })).toBe('No engine version uploaded')
    expect(appProblemText({ code: 'missing-runtime', missing: 'engine-record' })).toBe('The engine is not set up')
    expect(appProblemText({ code: 'invalid-engine-settings', field: 'url', reason: 'not an absolute URL' })).toBe('Engine setting url: not an absolute URL')
    expect(appProblemText({ code: 'missing-book-pack', bookSlug: 'fox' })).toBe('No version of the book “fox” uploaded')
    expect(appProblemText({ code: 'missing-icon', pack: { id: 'l', kind: 'lang', version: 2 } })).toBe('Language pack v2 has no icon')
    expect(appProblemText({ code: 'pack-not-ready', pack: { id: 'c', kind: 'core', version: 1 } })).toBe('Book pack v1 is not ready yet')
    expect(appProblemText({ code: 'other', unknownCode: 'future' })).toBe('Can’t be published (future)')
  })

  it('words a failed check and a check status', () => {
    expect(failureText({ type: 'audioRequired', severity: 'blocking', measured: null })).toBe('no audio')
    expect(failureText({ type: 'maxTextLength', severity: 'warning', measured: 14 })).toBe('too long, 14 characters (warning)')
    expect(failureText({ type: 'maxStones', severity: 'blocking', measured: 7 })).toBe('too many stones, 7')
    expect(CHECK_STATUS['check-failed']).toEqual({ label: 'Check failed', tone: 'grey' })
    expect(CHECK_STATUS.blocking).toEqual({ label: 'Blocking', tone: 'red' })
  })
})

describe('the check path (Git Issue #75, US6)', () => {
  it("reads the requirements check as the activity library's library check: the same counts, failing items by key", () => {
    const failed = [{ type: 'audioRequired' as const, severity: 'blocking' as const, measured: null }]
    const rule = {
      key: 'letters',
      label: 'Letters',
      assetType: 'grapheme' as const,
      needed: 3,
      allMustPass: false,
      matching: 2,
      passing: 1,
      short: 2,
      status: 'blocking' as const,
      failures: [{ id: 'g1', key: 'zu.grapheme.q', text: 'q', failed }],
      origin: 'core' as const,
      replaces: true,
      note: 'its app is gone',
    }
    const check = { engineSlug: 'wg', coreSlug: 'fox', languageCode: 'zu', engineList: null, coreList: { revision: 1, source: 'admin' as const }, status: 'blocking' as const, rules: [rule] }
    expect(checkFromRequirements(check)).toEqual({
      status: 'blocking',
      message: null,
      book: 'fox',
      rules: [
        { key: 'letters', label: 'Letters', assetType: 'grapheme', needed: 3, matching: 2, passing: 1, short: 2, status: 'blocking', note: 'its app is gone', failing: [{ key: 'zu.grapheme.q', text: 'q', failed }] },
      ],
    })
    expect(checkFromRequirements({ ...check, coreSlug: null, status: 'no-requirements', rules: [] })).toEqual({ status: 'no-requirements', message: null, book: null, rules: [] })
  })
})
