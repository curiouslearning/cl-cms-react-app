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

  it('lists the games switched on in the language', async () => {
    const { api } = await reviewer('game-reviewer', ['sw'])
    const games = await api.review.games('sw')
    expect(games.length).toBeGreaterThan(0)
    expect(games[0]).toEqual({ appKey: expect.any(String), title: expect.any(String), packs: expect.any(Array) })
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
