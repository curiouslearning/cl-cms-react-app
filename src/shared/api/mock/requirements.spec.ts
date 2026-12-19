import { ApiError } from '../errors'
import { createMockApi } from './createMockApi'

describe('mock requirements: a language asset set (CLT-130, as the API: the language manifest and live content)', () => {
  it("checks each game of the language's language manifest that ships, and says Publish ships an active language with one", async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const english = (await api.gameManifests.list()).find((m) => m.purpose === 'language' && m.langCode === 'en')
    if (!english) throw new Error('English has its language manifest')
    const games = (await api.gameManifests.get(english.id)).entries
    const answer = await api.requirements.languageAssets('en')
    expect(answer.apps.map((a) => a.appId)).toEqual(games.filter((g) => g.visible).map((g) => g.appId))
    expect(answer.apps.map((a) => a.appId)).toEqual(['feed-the-monster::en', 'word-garden:big-tree::en', 'word-garden:the-fox::en', 'story-reader:lost-kite::en'])
    expect(answer.published).toBe(true)
    await expect(api.requirements.languageAssets('zu')).resolves.toMatchObject({ published: false, apps: [] })
  })

  it('lists by key the library items live content points at, with the bytes of their stored files', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const letterA = controls.db.graphemes.find((g) => g.languageCode === 'en' && g.text === 'a')
    const sound = letterA && controls.db.sounds.find((s) => s.graphemeId === letterA.id)
    if (!letterA || !sound) throw new Error('English has the letter a with a sound')
    letterA.image = { dataUrl: 'data:image/png;base64,AAAA', type: 'image/png' }
    sound.audio = { dataUrl: 'data:audio/mpeg;base64,AAAAAA==', type: 'audio/mpeg' }
    const answer = await api.requirements.languageAssets('en')
    expect(answer.assets).toEqual(['a', 'c', 'm', 'n', 'p', 't'].map((l) => ({ key: `en.grapheme.${l}`, type: 'grapheme', size: l === 'a' ? 7 : 0 })))
    expect(answer.estimate).toMatchObject({ bytes: 7, unknownSizes: 0 })
  })

  it('is 404 for an unknown language, as the API is', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const failure = api.requirements.languageAssets('xx')
    await expect(failure).rejects.toBeInstanceOf(ApiError)
    await expect(failure).rejects.toMatchObject({ status: 404 })
  })
})

describe('mock requirements: checking a language (Git Issue #75, the check path; PIN: every rule reports 0 matching)', () => {
  const GAME = { engineSlug: 'feed-the-monster', coreSlug: null }

  it('answers no-requirements when no list is in use, for any role', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    await expect(api.requirements.check(GAME, 'en')).resolves.toMatchObject({
      ...GAME,
      languageCode: 'en',
      engineList: null,
      coreList: null,
      status: 'no-requirements',
      rules: [],
    })
  })

  it("checks a language against the game's active list, rule by rule", async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const rule = { key: 'letters', label: 'Letters', assetType: 'grapheme' as const, filter: {}, minCount: 3, allMustPass: false, validations: [] }
    await mock.api.requirements.save(GAME, { note: '', rules: [rule], baseRevision: null })
    mock.controls.signInAs('user')
    const check = await mock.api.requirements.check(GAME, 'en')
    expect(check).toMatchObject({ status: 'blocking', engineList: { revision: 1, source: 'admin' } })
    expect(check.rules).toEqual([expect.objectContaining({ key: 'letters', needed: 3, matching: 0, short: 3, origin: 'engine' })])
  })

  it.each([
    ['an unknown game', { engineSlug: 'nope', coreSlug: null }, 'en'],
    ['a book never uploaded', { engineSlug: 'word-garden', coreSlug: 'nope' }, 'en'],
    ['an unknown language', GAME, 'xx'],
  ])('is 404 for %s, as the API is', async (_, scope, language) => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.requirements.check(scope, language)).rejects.toMatchObject({ status: 404 })
  })
})
