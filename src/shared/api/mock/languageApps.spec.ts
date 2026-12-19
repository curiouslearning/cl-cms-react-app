import { ApiError, SessionExpiredError } from '../errors'
import { createMockApi } from './createMockApi'

const editor = () => createMockApi({ signedInAs: 'user' })

const keys = (list: { readonly apps: readonly { readonly appKey: string }[] }) => list.apps.map((a) => a.appKey)

describe('mock language apps (spec 024)', () => {
  it('lists one app per lang pack of the language, with its packs, in list order', async () => {
    const { api } = editor()
    const list = await api.languageApps.list('en')
    expect(list.langCode).toBe('en')
    // No saved order yet: by title.
    expect(keys(list)).toEqual(['feed-the-monster', 'sight-words', 'word-garden:big-tree', 'word-garden:the-fox', 'story-reader:lost-kite'])
    const ftm = list.apps.find((a) => a.appKey === 'feed-the-monster')
    expect(ftm).toMatchObject({ state: 'on', isDefaultTitle: true, order: null, hasIcon: true, problems: [], visible: true })
    // The newest language pack (v2) goes live with the newest engine pack.
    expect(ftm?.packs.map((p) => `${p.kind} v${String(p.version)}`)).toEqual(['engine v2', 'lang v2'])
  })

  it('names the problems the API names: a missing icon keeps the app from being visible', async () => {
    const { api } = editor()
    const list = await api.languageApps.list('en')
    const sight = list.apps.find((a) => a.appKey === 'sight-words')
    expect(sight).toMatchObject({ hasIcon: false, visible: false, problems: [{ code: 'missing-icon' }] })
    expect(list.visibleCount).toBe(list.apps.filter((a) => a.visible).length)
  })

  it('answers an empty list for a language without lang packs, and 404 for an unknown language', async () => {
    const { api } = editor()
    await expect(api.languageApps.list('zu')).resolves.toEqual({ langCode: 'zu', apps: [], visibleCount: 0 })
    await expect(api.languageApps.list('xx')).rejects.toMatchObject({ status: 404 })
  })

  it('turns an app off and on; on with nothing else deletes the override', async () => {
    const { api, controls } = editor()
    const off = await api.languageApps.setState('en', 'feed-the-monster', 'off')
    expect(off.apps.find((a) => a.appKey === 'feed-the-monster')).toMatchObject({ state: 'off', visible: false })
    expect(controls.db.languageAppOverrides).toHaveLength(1)
    await api.languageApps.setState('en', 'feed-the-monster', 'on')
    expect(controls.db.languageAppOverrides).toHaveLength(0)
  })

  it('records who changed an override and when', async () => {
    const { api, controls } = editor()
    await api.languageApps.setState('en', 'feed-the-monster', 'removed')
    expect(controls.db.languageAppOverrides[0]).toMatchObject({ state: 'removed', updatedBy: expect.stringContaining('@') as unknown })
  })

  it('sets a trimmed title, and an empty one restores the default', async () => {
    const { api } = editor()
    const named = await api.languageApps.setTitle('en', 'feed-the-monster', '  Monster  ')
    expect(named.apps.find((a) => a.appKey === 'feed-the-monster')).toMatchObject({ title: 'Monster', isDefaultTitle: false })
    const cleared = await api.languageApps.setTitle('en', 'feed-the-monster', '')
    const app = cleared.apps.find((a) => a.appKey === 'feed-the-monster')
    expect(app?.isDefaultTitle).toBe(true)
    expect(app?.title).toBe(app?.defaultTitle)
  })

  it('saves an order naming every app that is not removed; removed apps are left out', async () => {
    const { api } = editor()
    await api.languageApps.setState('en', 'sight-words', 'removed')
    const before = (await api.languageApps.list('en')).apps.filter((a) => a.state !== 'removed').map((a) => a.appKey)
    const reversed = [...before].reverse()
    const after = await api.languageApps.setOrder('en', reversed)
    expect(after.apps.filter((a) => a.state !== 'removed').map((a) => a.appKey)).toEqual(reversed)
    expect(after.apps.at(-1)?.appKey).toBe('sight-words')
  })

  it('refuses an order that misses, repeats or names an unknown or removed app (400), and changes nothing', async () => {
    const { api, controls } = editor()
    await api.languageApps.setState('en', 'sight-words', 'removed')
    const listed = (await api.languageApps.list('en')).apps.filter((a) => a.state !== 'removed').map((a) => a.appKey)
    const [first = '', ...rest] = listed
    for (const bad of [rest, [first, first, ...rest.slice(1)], [...listed, 'nope'], [...listed, 'sight-words']]) {
      await expect(api.languageApps.setOrder('en', bad)).rejects.toMatchObject({ status: 400 })
    }
    expect(controls.db.languageAppOverrides).toHaveLength(1)
  })

  it('answers 404 for an unknown app, but a removed app can be set back on', async () => {
    const { api } = editor()
    await expect(api.languageApps.setState('en', 'nope', 'off')).rejects.toBeInstanceOf(ApiError)
    await api.languageApps.setState('en', 'feed-the-monster', 'removed')
    const back = await api.languageApps.setState('en', 'feed-the-monster', 'on')
    expect(back.apps.find((a) => a.appKey === 'feed-the-monster')?.state).toBe('on')
  })

  it('resets an app: state, title and order go back to automatic', async () => {
    const { api } = editor()
    await api.languageApps.setState('en', 'feed-the-monster', 'off')
    await api.languageApps.setTitle('en', 'feed-the-monster', 'Monster')
    await api.languageApps.reset('en', 'feed-the-monster')
    const app = (await api.languageApps.list('en')).apps.find((a) => a.appKey === 'feed-the-monster')
    expect(app).toMatchObject({ state: 'on', isDefaultTitle: true, order: null })
  })

  it('lets contributors read but not change (403), and needs a session', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    await expect(api.languageApps.list('en')).resolves.toMatchObject({ langCode: 'en' })
    await expect(api.languageApps.setState('en', 'feed-the-monster', 'off')).rejects.toMatchObject({ status: 403 })
    await expect(createMockApi().api.languageApps.list('en')).rejects.toBeInstanceOf(SessionExpiredError)
  })
})

describe('mock language apps: the API rules the review found (spec 024, T015)', () => {
  it('sets a removed app back on even when its lang pack is gone', async () => {
    const { api, controls } = editor()
    await api.languageApps.setState('en', 'sight-words', 'removed')
    controls.db.items = controls.db.items.filter((i) => !(i.kind === 'lang' && i.engineSlug === 'sight-words'))
    await expect(api.languageApps.setState('en', 'sight-words', 'on')).resolves.toMatchObject({ langCode: 'en' })
    expect(controls.db.languageAppOverrides).toEqual([])
    await expect(api.languageApps.setState('en', 'sight-words', 'off')).rejects.toMatchObject({ status: 404 })
  })

  it('checks the length of a title as sent, before trimming (400 over 200 characters)', async () => {
    const { api } = editor()
    await expect(api.languageApps.setTitle('en', 'feed-the-monster', `${'a'.repeat(199)}  `)).rejects.toMatchObject({ status: 400 })
    await expect(api.languageApps.setTitle('en', 'feed-the-monster', 'a'.repeat(200))).resolves.toMatchObject({ langCode: 'en' })
  })
})

describe('mock language apps: a language manifest in QA (Git Issue 122)', () => {
  it("refuses a change of the Apps tab with 409 MANIFEST_IN_QA while the language's manifest is in QA", async () => {
    const { api } = editor()
    // Before the manifests are first read too: the manifest it will get is in QA.
    await expect(api.languageApps.setState('haitian-creole', 'feed-the-monster', 'off')).rejects.toMatchObject({ status: 409, code: 'MANIFEST_IN_QA' })
    await api.gameManifests.list()
    await expect(api.languageApps.setState('haitian-creole', 'feed-the-monster', 'off')).rejects.toMatchObject({ status: 409, code: 'MANIFEST_IN_QA' })
    await expect(api.languageApps.setTitle('haitian-creole', 'feed-the-monster', 'Lisen')).rejects.toMatchObject({ status: 409, code: 'MANIFEST_IN_QA' })
    await expect(api.languageApps.setOrder('haitian-creole', ['feed-the-monster'])).rejects.toMatchObject({ status: 409, code: 'MANIFEST_IN_QA' })
    await expect(api.languageApps.reset('haitian-creole', 'feed-the-monster')).rejects.toMatchObject({ status: 409, code: 'MANIFEST_IN_QA' })
    await expect(api.languageApps.setState('en', 'feed-the-monster', 'off')).resolves.toMatchObject({ langCode: 'en' })
  })
})
