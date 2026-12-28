import { REVIEWER_ROLES, type CmsApi, type ReviewerRole } from '@/shared/api'

import { createMockApi } from './createMockApi'

/** Signs in a reviewer an admin has added with these languages. */
async function reviewer(role: ReviewerRole, reviewLanguages: readonly string[]) {
  const mock = createMockApi({ signedInAs: 'admin' })
  await mock.api.users.add({ email: 'juma@partner.org', note: '', role, reviewLanguages })
  mock.controls.signInAs(role)
  return mock
}
const letters = { language: 'en', type: 'grapheme', limit: 2, offset: 0 } as const

describe('mock API: review (Git Issue 61)', () => {
  it('gives a reviewer only the languages an admin gave them', async () => {
    const { api } = await reviewer('asset-reviewer', ['sw', 'en'])
    expect((await api.review.languages()).map((l) => l.code).sort()).toEqual(['en', 'sw'])
    await expect(api.review.assets({ ...letters, language: 'zu' })).rejects.toMatchObject({ status: 403, message: 'You do not review this language' })
  })

  it('has no language for a reviewer nobody added', async () => {
    const { api } = createMockApi({ signedInAs: 'asset-reviewer' })
    await expect(api.review.languages()).resolves.toEqual([])
  })

  it('pages the assets of a type by text, with a recording for each sound of a letter and one for a word', async () => {
    const { api, controls } = await reviewer('asset-reviewer', ['en'])
    const page = await api.review.assets(letters)
    const texts = controls.db.graphemes.filter((g) => g.languageCode === 'en').map((g) => g.text).sort((a, b) => a.localeCompare(b))
    expect(page).toMatchObject({ total: texts.length, limit: 2, offset: 0 })
    expect(page.items.map((i) => i.text)).toEqual(texts.slice(0, 2))
    expect(page.items[0]?.recordings.every((r) => r.label !== null)).toBe(true)
    const word = (await api.review.assets({ ...letters, type: 'word' })).items[0]
    expect(word?.recordings).toHaveLength(1)
    expect(word?.recordings[0]?.label).toBeNull()
  })

  it('orders assets as the API does, whatever language this machine is in', async () => {
    const { api, controls } = await reviewer('asset-reviewer', ['en'])
    const letter = controls.db.graphemes.find((g) => g.languageCode === 'en')
    if (!letter) throw new Error('the mock has no English letter')
    controls.db.graphemes = ['ö', 'z', 'O', 'o'].map((text, i) => ({ ...letter, id: `g${String(i)}`, text }))
    const german = jest.spyOn(String.prototype, 'localeCompare').mockImplementation(() => 0)
    const page = await api.review.assets({ ...letters, limit: 10 })
    german.mockRestore()
    expect(page.items.map((i) => i.text)).toEqual(['o', 'O', 'ö', 'z'])
  })

  it('lists the games of the live revision with their versions, not one switched on or renamed since', async () => {
    const { api, controls } = await reviewer('game-reviewer', ['en'])
    const live = [
      { appKey: 'feed-the-monster', title: 'Feed The Monster', packs: [{ kind: 'engine', version: 1 }, { kind: 'lang', version: 1 }] },
      { appKey: 'word-garden:the-fox', title: 'The Fox', packs: [{ kind: 'engine', version: 1 }, { kind: 'core', version: 1 }, { kind: 'lang', version: 1 }] },
    ]
    await expect(api.review.games('en')).resolves.toEqual(live)
    controls.signInAs('admin')
    const manifest = (await api.gameManifests.list()).find((m) => m.purpose === 'language' && m.langCode === 'en')
    if (!manifest) throw new Error('the mock has no English manifest')
    await api.gameManifests.changeEntry(manifest.id, 'feed-the-monster', { title: 'Monster' }, manifest.version)
    controls.signInAs('game-reviewer')
    await expect(api.review.games('en')).resolves.toEqual(live)
    controls.signInAs('admin')
    await api.revisions.publish()
    controls.signInAs('game-reviewer')
    const published = await api.review.games('en')
    expect(published.map((g) => g.title)).toContain('Monster')
    expect(published.length).toBeGreaterThan(live.length)
    controls.signInAs('admin')
    await api.revisions.rollback(3)
    controls.signInAs('game-reviewer')
    await expect(api.review.games('en')).resolves.toEqual(live)
  })

  it('lists no game when nothing is live or the language is no longer Active, and leaves out one whose part is gone', async () => {
    const { api, controls } = await reviewer('game-reviewer', ['en', 'hi'])
    await expect(api.review.games('hi')).resolves.toEqual([])
    const engine = controls.db.revisions.files['3']?.[0]?.itemIds[0]
    controls.db.items = controls.db.items.filter((item) => item.id !== engine)
    expect((await api.review.games('en')).map((g) => g.appKey)).toEqual(['word-garden:the-fox'])
    controls.db.languages = controls.db.languages.map((l) => (l.code === 'en' ? { ...l, status: 'retired' } : l))
    await expect(api.review.games('en')).resolves.toEqual([])
    controls.db.languages = controls.db.languages.map((l) => (l.code === 'en' ? { ...l, status: 'active' } : l))
    controls.db.revisions.list = []
    await expect(api.review.games('en')).resolves.toEqual([])
  })

  it("refuses each reviewer role the other's reads", async () => {
    await expect((await reviewer('asset-reviewer', ['sw'])).api.review.games('sw')).rejects.toMatchObject({ status: 403 })
    await expect((await reviewer('game-reviewer', ['en'])).api.review.assets(letters)).rejects.toMatchObject({ status: 403 })
  })

  it.each(['admin', 'user', 'contributor'] as const)('refuses %s', async (role) => {
    const { api } = createMockApi({ signedInAs: role })
    await expect(api.review.languages()).rejects.toMatchObject({ status: 403 })
  })

  it.each(REVIEWER_ROLES)('refuses %s everything else, reads and writes', async (role) => {
    const { api } = await reviewer(role, ['en'])
    const others: ((a: CmsApi) => Promise<unknown>)[] = [
      (a) => a.languages.list(),
      (a) => a.words.list('en'),
      (a) => a.words.create({ languageCode: 'en', text: 'x', segments: [] }),
      (a) => a.users.list(),
      (a) => a.tokens.listOwn(),
    ]
    for (const call of others) await expect(call(api)).rejects.toMatchObject({ status: 403, message: 'Reviewers can only use their review pages' })
  })
})
