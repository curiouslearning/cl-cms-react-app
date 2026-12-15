import { ApiError } from '../errors'
import { createMockApi } from './createMockApi'

describe('mock requirements: a language asset set (CLT-130, PIN: the mock publishes no app)', () => {
  it('answers an empty set that Publish does not ship, for a known language', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const answer = await api.requirements.languageAssets('en')
    expect(answer).toMatchObject({ langCode: 'en', published: false, assets: [], apps: [] })
    expect(answer.estimate).toMatchObject({ bytes: 0, unknownSizes: 0 })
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
