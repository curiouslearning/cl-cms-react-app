import { ApiError } from '../errors'
import { createMockApi } from './createMockApi'

const englishOf = async (api: ReturnType<typeof createMockApi>['api']) => {
  const summary = (await api.gameManifests.list()).find((m) => m.langCode === 'en' && m.purpose === 'language')
  if (!summary) throw new Error('no English manifest')
  return api.gameManifests.get(summary.id)
}

describe('mock manifests (Git Issue 123, API DEVSPEC 39)', () => {
  it('makes one language manifest per language on the first read, by the CMS, from its app list, in code order', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'contributor' })
    const list = await api.gameManifests.list()
    expect(list.map((m) => m.langCode)).toEqual(controls.db.languages.map((l) => l.code).sort())
    expect(list.every((m) => m.purpose === 'language' && m.version === 1 && m.createdBy === 'system')).toBe(true)
    expect(list.find((m) => m.langCode === 'en')?.name).toBe('English')
    // A second read makes nothing more.
    await api.gameManifests.list()
    expect(controls.db.gameManifests).toHaveLength(list.length)
  })

  it("pins each game's parts to what the app list chose, with the newest version and the checks", async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const english = await englishOf(api)
    const apps = await api.languageApps.list('en')
    expect(english.entries.map((e) => e.appKey)).toEqual(apps.apps.filter((a) => a.state !== 'removed').map((a) => a.appKey))
    const ftm = english.entries.find((e) => e.appKey === 'feed-the-monster')
    expect(ftm?.parts).toEqual([
      { kind: 'engine', pinned: { id: 'item-002', version: 2, ready: true }, newest: { id: 'item-002', version: 2 }, newerAvailable: false },
      { kind: 'lang', pinned: { id: 'item-004', version: 2, ready: true }, newest: { id: 'item-004', version: 2 }, newerAvailable: false },
    ])
    expect(english.entries.every((e) => e.check !== null)).toBe(true)
  })

  it('moves a pin back, raising the version, and marks the newer version available', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const english = await englishOf(api)
    const moved = await api.gameManifests.pin(english.id, 'feed-the-monster', 'engine', 'item-001', 1)
    expect(moved.version).toBe(2)
    expect(moved.updatedBy).toBe(controls.db.session.user?.email)
    expect(moved.entries.find((e) => e.appKey === 'feed-the-monster')?.parts[0]).toMatchObject({ pinned: { id: 'item-001', version: 1 }, newerAvailable: true })
    // The same pin again changes nothing.
    await expect(api.gameManifests.pin(english.id, 'feed-the-monster', 'engine', 'item-001', 2)).resolves.toMatchObject({ version: 2 })
  })

  it('refuses a stale version, a version of another part, an unknown version and a book pin on a game without one', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const { id } = await englishOf(api)
    await expect(api.gameManifests.pin(id, 'feed-the-monster', 'engine', 'item-001', 7)).rejects.toMatchObject({ status: 409, code: 'MANIFEST_CHANGED', details: { version: 1 } })
    await expect(api.gameManifests.pin(id, 'feed-the-monster', 'engine', 'item-005', 1)).rejects.toMatchObject({ status: 422, code: 'PIN_WRONG_SLOT' })
    await expect(api.gameManifests.pin(id, 'feed-the-monster', 'lang', 'nope', 1)).rejects.toMatchObject({ status: 422, code: 'UNKNOWN_VERSION' })
    await expect(api.gameManifests.pin(id, 'feed-the-monster', 'core', 'item-001', 1)).rejects.toMatchObject({ status: 400 })
  })

  it('removes a game, offers it to add again, and adds it back at the end', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const english = await englishOf(api)
    const removed = await api.gameManifests.removeEntry(english.id, 'feed-the-monster', 1)
    expect(removed.entries.map((e) => e.appKey)).not.toContain('feed-the-monster')
    expect(removed.available.map((g) => g.appKey)).toContain('feed-the-monster')
    const added = await api.gameManifests.addEntry(english.id, 'feed-the-monster', 2)
    expect(added.version).toBe(3)
    expect(added.entries.at(-1)).toMatchObject({ appKey: 'feed-the-monster', position: added.entries.length, enabled: true })
    await expect(api.gameManifests.addEntry(english.id, 'feed-the-monster', 3)).rejects.toMatchObject({ status: 409, code: 'ENTRY_EXISTS' })
  })

  it('refuses contributors (403) and an unknown manifest (404)', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const { id } = await englishOf(api)
    await expect(api.gameManifests.removeEntry(id, 'feed-the-monster', 1)).rejects.toMatchObject({ status: 403 })
    await expect(api.gameManifests.get('nope')).rejects.toMatchObject({ status: 404 })
  })

  it('refuses deleting a version a manifest pins with VERSION_IS_PINNED, naming the manifests, force or not', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const english = await englishOf(api)
    const error: unknown = await api.content.deleteVersion('item-004', { force: true }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, code: 'VERSION_IS_PINNED', details: { manifests: [{ id: english.id, name: 'English', langCode: 'en' }] } })
    expect(controls.db.items.some((i) => i.id === 'item-004')).toBe(true)
  })

  it('shows a pinned version that is gone as nothing pinned, with its problem', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const english = await englishOf(api)
    controls.db.items = controls.db.items.filter((i) => i.id !== 'item-004')
    const ftm = (await api.gameManifests.get(english.id)).entries.find((e) => e.appKey === 'feed-the-monster')
    expect(ftm?.parts[1]?.pinned).toBeNull()
    expect(ftm?.problems).toContainEqual({ code: 'pinned-version-missing', kind: 'lang', itemId: 'item-004' })
    expect(ftm?.visible).toBe(false)
  })
})
