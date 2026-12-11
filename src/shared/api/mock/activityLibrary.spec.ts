import { ApiError, SessionExpiredError } from '../errors'
import type { RequirementRule } from '../types'
import { createMockApi } from './createMockApi'

const rule = (key: string, minCount: number): RequirementRule => ({
  key,
  label: `Rule ${key}`,
  assetType: 'word',
  filter: {},
  minCount,
  allMustPass: false,
  validations: [],
})

describe('mock activity library (Git Issue #46)', () => {
  it('lists every engine by title, a game with its languages and a book player with its books, as the API does', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const { engines } = await api.activityLibrary.tree()
    expect(engines.map((e) => [e.title, e.kind, e.initialized, e.engine.count])).toEqual([
      ['Feed The Monster', 'game', true, 2],
      ['number-hop', 'game', false, 0],
      ['Sight Words', 'game', true, 1],
      ['Story Reader', 'book-player', true, 1],
      ['Word Garden', 'book-player', true, 1],
    ])
    const ftm = engines[0]
    expect(ftm?.engine.newest?.version).toBe(2)
    expect(ftm?.books).toEqual([])
    // Languages by display name.
    expect(ftm?.languages.map((l) => [l.languageDisplayName, l.lang.count, l.lang.newest?.version])).toEqual([
      ['English', 2, 2],
      ['Haitian Creole', 1, 1],
      ['Hindi', 1, 1],
      ['Swahili', 1, 1],
    ])
    const reader = engines.find((e) => e.slug === 'story-reader')
    // A reserved book with no record title and no upload shows by its slug, with no version.
    expect(reader?.books.map((b) => [b.title, b.initialized, b.core.count, b.languages.map((l) => l.langCode)])).toEqual([
      ['moon-song', false, 0, []],
      ['The Lost Kite', true, 1, ['en', 'hi']],
    ])
    expect(reader?.languages).toEqual([])
  })

  it('answers an engine with its settings, versions newest first and the requirements lists in force', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.requirements.save({ engineSlug: 'word-garden', coreSlug: null }, { note: 'first', rules: [rule('a', 2), rule('b', 1)], baseRevision: null })
    await api.requirements.save({ engineSlug: 'word-garden', coreSlug: 'the-fox' }, { note: 'book', rules: [rule('c', 1)], baseRevision: null })
    const detail = await api.activityLibrary.engine('word-garden')
    expect(detail.settings).toEqual({ orientation: 'landscape', userType: 'child', cacheable: true, urlTemplate: 'https://wg.example.org/{book}/?cr_lang={lang}' })
    expect(detail.requirements).toEqual({ source: 'admin', revision: 1, ruleCount: 2 })
    expect(detail.versions.map((v) => v.version)).toEqual([1])
    expect(detail.books.map((b) => [b.slug, b.versions.length, b.requirements])).toEqual([
      ['big-tree', 1, null],
      ['the-fox', 1, { source: 'admin', revision: 1, ruleCount: 1 }],
    ])
  })

  it('answers a reserved engine without settings, and 404 for an unknown one', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.activityLibrary.engine('number-hop')).resolves.toMatchObject({ initialized: false, settings: null, versions: [], requirements: null })
    const failure = api.activityLibrary.engine('nope')
    await expect(failure).rejects.toBeInstanceOf(ApiError)
    await expect(failure).rejects.toMatchObject({ status: 404 })
  })

  it('answers a language tier with its versions, its app and the library check of the lists in force', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const before = await api.activityLibrary.language('word-garden', 'sw', 'the-fox')
    expect(before).toMatchObject({
      engine: { slug: 'word-garden', title: 'Word Garden', kind: 'book-player' },
      book: { slug: 'the-fox', title: 'The Fox' },
      language: { code: 'sw', displayName: 'Swahili' },
      app: { appKey: 'word-garden:the-fox', state: 'on', visible: false, problems: [{ code: 'missing-icon' }] },
      library: { appId: 'word-garden:the-fox::sw', status: 'no-requirements', rules: [] },
    })
    expect(before.versions.map((v) => v.version)).toEqual([1])

    await api.requirements.save({ engineSlug: 'word-garden', coreSlug: null }, { note: 'first', rules: [rule('a', 2)], baseRevision: null })
    const after = await api.activityLibrary.language('word-garden', 'sw', 'the-fox')
    expect(after.library).toMatchObject({ status: 'blocking', rules: [{ key: 'a', needed: 2, matching: 0, short: 2, status: 'blocking', failing: [] }] })
  })

  it('answers a game’s tier without a book, and 404 for a tier with no version', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.activityLibrary.language('feed-the-monster', 'en', null)).resolves.toMatchObject({
      book: null,
      versions: [{ version: 2 }, { version: 1 }],
      app: { appKey: 'feed-the-monster', visible: true },
    })
    await expect(api.activityLibrary.language('feed-the-monster', 'zu', null)).rejects.toMatchObject({ status: 404 })
    await expect(api.activityLibrary.language('nope', 'en', null)).rejects.toMatchObject({ status: 404 })
  })

  it('needs a session', async () => {
    const { api } = createMockApi()
    await expect(api.activityLibrary.tree()).rejects.toBeInstanceOf(SessionExpiredError)
  })
})
