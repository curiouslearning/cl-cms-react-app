import { ApiError, SessionExpiredError } from '../errors'
import { createMockApi } from './createMockApi'

const editor = () => createMockApi({ signedInAs: 'user' })

const keys = (list: { readonly apps: readonly { readonly appKey: string }[] }) => list.apps.map((a) => a.appKey)

describe('mock language apps (spec 024)', () => {
  it('lists one app per lang pack of the language, with its packs, in list order', async () => {
    const { api } = editor()
    const list = await api.languageApps.list('en')
    expect(list.langCode).toBe('en')
    // The language manifest made from the automatic list: by title.
    expect(keys(list)).toEqual(['feed-the-monster', 'sight-words', 'word-garden:big-tree', 'word-garden:the-fox', 'story-reader:lost-kite'])
    const ftm = list.apps.find((a) => a.appKey === 'feed-the-monster')
    expect(ftm).toMatchObject({ state: 'on', isDefaultTitle: true, order: 1, hasIcon: true, problems: [], visible: true })
    // English's manifest pins the newest language pack (v2) and engine pack (v2); Publish ships the pins (Git Issue 148).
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
    await expect(api.languageApps.list('zu')).resolves.toMatchObject({ langCode: 'zu', apps: [], visibleCount: 0 })
    await expect(api.languageApps.list('xx')).rejects.toMatchObject({ status: 404 })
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
    const { api } = editor()
    await api.languageApps.setState('en', 'sight-words', 'removed')
    const { manifest, apps } = await api.languageApps.list('en')
    const listed = apps.filter((a) => a.state !== 'removed').map((a) => a.appKey)
    const [first = '', ...rest] = listed
    for (const bad of [rest, [first, first, ...rest.slice(1)], [...listed, 'nope'], [...listed, 'sight-words']]) {
      await expect(api.languageApps.setOrder('en', bad)).rejects.toMatchObject({ status: 400 })
    }
    expect((await api.languageApps.list('en')).manifest?.version).toBe(manifest?.version)
  })

  it('answers 404 for an app that is not in the list, and for a title on a removed app', async () => {
    const { api } = editor()
    await expect(api.languageApps.setState('en', 'nope', 'off')).rejects.toBeInstanceOf(ApiError)
    await api.languageApps.setState('en', 'feed-the-monster', 'removed')
    await expect(api.languageApps.setTitle('en', 'feed-the-monster', 'Monster')).rejects.toMatchObject({ status: 404 })
    await expect(api.languageApps.reset('en', 'nope')).rejects.toMatchObject({ status: 404 })
  })

  it('resets an app: on with its default title, in the same place', async () => {
    const { api } = editor()
    await api.languageApps.setState('en', 'feed-the-monster', 'off')
    await api.languageApps.setTitle('en', 'feed-the-monster', 'Monster')
    const before = (await api.languageApps.list('en')).apps.find((a) => a.appKey === 'feed-the-monster')
    await api.languageApps.reset('en', 'feed-the-monster')
    const app = (await api.languageApps.list('en')).apps.find((a) => a.appKey === 'feed-the-monster')
    expect(app).toMatchObject({ state: 'on', isDefaultTitle: true, order: before?.order })
  })

  it('lets contributors read but not change (403), and needs a session', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    await expect(api.languageApps.list('en')).resolves.toMatchObject({ langCode: 'en' })
    await expect(api.languageApps.setState('en', 'feed-the-monster', 'off')).rejects.toMatchObject({ status: 403 })
    await expect(createMockApi().api.languageApps.list('en')).rejects.toBeInstanceOf(SessionExpiredError)
  })

  it('checks the length of a title as sent, before trimming (400 over 200 characters, T015)', async () => {
    const { api } = editor()
    await expect(api.languageApps.setTitle('en', 'feed-the-monster', `${'a'.repeat(199)}  `)).rejects.toMatchObject({ status: 400 })
    await expect(api.languageApps.setTitle('en', 'feed-the-monster', 'a'.repeat(200))).resolves.toMatchObject({ langCode: 'en' })
  })
})

describe('mock language apps: a view of the language manifest (Git Issue 124)', () => {
  it('lists the language manifest: its games in position order, then the games it does not list as removed', async () => {
    const { api } = editor()
    const list = await api.languageApps.list('en')
    const manifest = (await api.gameManifests.list()).find((m) => m.purpose === 'language' && m.langCode === 'en')
    expect(list.manifest).toEqual({ id: manifest?.id, version: manifest?.version, state: manifest?.state })
    const full = await api.gameManifests.get(manifest?.id ?? '')
    expect(list.apps.filter((a) => a.state !== 'removed').map((a) => [a.appKey, a.order])).toEqual(full.entries.map((e) => [e.appKey, e.position]))
  })

  it('writes the language manifest: each change raises its version and names who made it; no change keeps it', async () => {
    const { api } = editor()
    const { manifest } = await api.languageApps.list('en')
    const off = await api.languageApps.setState('en', 'feed-the-monster', 'off')
    expect(off.manifest?.version).toBe((manifest?.version ?? 0) + 1)
    const again = await api.languageApps.setState('en', 'feed-the-monster', 'off')
    expect(again.manifest?.version).toBe(off.manifest?.version)
    const stored = await api.gameManifests.get(manifest?.id ?? '')
    expect(stored).toMatchObject({ updatedBy: expect.stringContaining('@') as unknown })
    expect(stored.entries.find((e) => e.appKey === 'feed-the-monster')?.enabled).toBe(false)
  })

  it('takes a removed game out with its title, and adds it back at the end with its default title', async () => {
    const { api } = editor()
    await api.languageApps.setTitle('en', 'feed-the-monster', 'Monster')
    const removed = await api.languageApps.setState('en', 'feed-the-monster', 'removed')
    expect(removed.apps.find((a) => a.appKey === 'feed-the-monster')).toMatchObject({ state: 'removed', title: 'Feed The Monster', isDefaultTitle: true, order: null })
    const back = await api.languageApps.setState('en', 'feed-the-monster', 'on')
    const listed = back.apps.filter((a) => a.state !== 'removed')
    expect(listed.at(-1)).toMatchObject({ appKey: 'feed-the-monster', state: 'on', isDefaultTitle: true, order: listed.length })
    expect(listed.at(-1)?.packs.map((p) => `${p.kind} v${String(p.version)}`)).toEqual(['engine v2', 'lang v2'])
  })

  it('shows a change made on the Manifests page', async () => {
    const { api } = editor()
    const { manifest } = await api.languageApps.list('en')
    await api.gameManifests.changeEntry(manifest?.id ?? '', 'sight-words', { title: 'Words' }, manifest?.version ?? 0)
    const list = await api.languageApps.list('en')
    expect(list.apps.find((a) => a.appKey === 'sight-words')).toMatchObject({ title: 'Words', isDefaultTitle: false })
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
