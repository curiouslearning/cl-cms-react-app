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
  describe('the writes of Git Issue 116', () => {
    it('creates an empty study manifest at version 1 and lists it after the language manifest', async () => {
      const { api, controls } = createMockApi({ signedInAs: 'user' })
      const made = await api.gameManifests.create({ purpose: 'study', langCode: 'en', name: '  Grade 1 study ', description: 'Pilot schools' })
      expect(made).toMatchObject({ purpose: 'study', langCode: 'en', name: 'Grade 1 study', description: 'Pilot schools', version: 1, entries: [] })
      expect(made.createdBy).toBe(controls.db.session.user?.email)
      const english = (await api.gameManifests.list()).filter((m) => m.langCode === 'en')
      expect(english.map((m) => m.purpose)).toEqual(['language', 'study'])
    })

    it('refuses a language manifest, a retired language and an unknown language', async () => {
      const { api } = createMockApi({ signedInAs: 'user' })
      await expect(api.gameManifests.create({ purpose: 'language', langCode: 'en', name: 'x' })).rejects.toMatchObject({ status: 422, code: 'LANGUAGE_PURPOSE' })
      await expect(api.gameManifests.create({ purpose: 'pilot', langCode: 'bn', name: 'x' })).rejects.toMatchObject({ status: 409, code: 'LANGUAGE_RETIRED' })
      await expect(api.gameManifests.create({ purpose: 'pilot', langCode: 'zz', name: 'x' })).rejects.toMatchObject({ status: 404 })
    })

    it('renames and describes, raising the version only when something changes', async () => {
      const { api } = createMockApi({ signedInAs: 'user' })
      const { id } = await englishOf(api)
      const renamed = await api.gameManifests.update(id, { name: ' English main ', description: 'All devices' }, 1)
      expect(renamed).toMatchObject({ name: 'English main', description: 'All devices', version: 2 })
      await expect(api.gameManifests.update(id, { name: 'English main' }, 2)).resolves.toMatchObject({ version: 2 })
      await expect(api.gameManifests.update(id, { name: 'x' }, 1)).rejects.toMatchObject({ status: 409, code: 'MANIFEST_CHANGED' })
    })

    it('deletes an other manifest and refuses a language manifest', async () => {
      const { api } = createMockApi({ signedInAs: 'user' })
      const english = await englishOf(api)
      const study = await api.gameManifests.create({ purpose: 'study', langCode: 'en', name: 'Study' })
      await expect(api.gameManifests.remove(study.id, 1)).resolves.toBeUndefined()
      await expect(api.gameManifests.get(study.id)).rejects.toMatchObject({ status: 404 })
      await expect(api.gameManifests.remove(english.id, 1)).rejects.toMatchObject({ status: 409, code: 'LANGUAGE_MANIFEST' })
    })

    it('switches a game off and on and sets or resets its title', async () => {
      const { api } = createMockApi({ signedInAs: 'user' })
      const { id } = await englishOf(api)
      const off = await api.gameManifests.changeEntry(id, 'feed-the-monster', { enabled: false }, 1)
      expect(off.entries.find((e) => e.appKey === 'feed-the-monster')).toMatchObject({ enabled: false, visible: false })
      const titled = await api.gameManifests.changeEntry(id, 'feed-the-monster', { enabled: true, title: '  Monster  ' }, 2)
      expect(titled.entries.find((e) => e.appKey === 'feed-the-monster')).toMatchObject({ enabled: true, title: 'Monster', isDefaultTitle: false })
      const reset = await api.gameManifests.changeEntry(id, 'feed-the-monster', { title: ' ' }, 3)
      expect(reset.entries.find((e) => e.appKey === 'feed-the-monster')?.isDefaultTitle).toBe(true)
      expect(reset.version).toBe(4)
    })

    it('orders the games, and refuses an order that does not name every game once', async () => {
      const { api } = createMockApi({ signedInAs: 'user' })
      const english = await englishOf(api)
      const keys = english.entries.map((e) => e.appKey)
      const reversed = await api.gameManifests.order(english.id, [...keys].reverse(), 1)
      expect(reversed.entries.map((e) => e.appKey)).toEqual([...keys].reverse())
      expect(reversed.version).toBe(keys.length > 1 ? 2 : 1)
      await expect(api.gameManifests.order(english.id, keys.slice(1), reversed.version)).rejects.toMatchObject({ status: 400 })
    })
  })
})

describe('mock manifest states (Git Issue 122, the API rules of R-55)', () => {
  const languageManifest = async (api: ReturnType<typeof createMockApi>['api'], langCode: string) => {
    const summary = (await api.gameManifests.list()).find((m) => m.langCode === langCode && m.purpose === 'language')
    if (!summary) throw new Error(`no ${langCode} manifest`)
    return summary
  }

  it('seeds the three states: Haitian Creole in QA, Hindi and Zulu in Development, the others in Production', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const states = Object.fromEntries((await api.gameManifests.list()).map((m) => [m.langCode, m.state]))
    expect(states).toEqual({ bn: 'production', en: 'production', 'haitian-creole': 'qa', hi: 'development', sw: 'production', zu: 'development' })
  })

  it('starts a language added later, and a new study manifest, in Development', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.gameManifests.list()
    await api.languages.create({ code: 'yo', displayName: 'Yoruba', displayNameNative: 'Yorùbá', description: '' })
    expect((await languageManifest(api, 'yo')).state).toBe('development')
    const study = await api.gameManifests.create({ purpose: 'study', langCode: 'en', name: 'Pilot study' })
    expect(study.state).toBe('development')
  })

  it('refuses every change of a manifest in QA with 409 MANIFEST_IN_QA, before the version, and changes nothing', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const { id, version } = await languageManifest(api, 'haitian-creole')
    const inQa = { status: 409, code: 'MANIFEST_IN_QA', details: { state: 'qa' } }
    await expect(api.gameManifests.update(id, { name: 'New name' }, version)).rejects.toMatchObject(inQa)
    await expect(api.gameManifests.update(id, { name: 'New name' }, 99)).rejects.toMatchObject(inQa)
    await expect(api.gameManifests.changeEntry(id, 'feed-the-monster', { enabled: false }, version)).rejects.toMatchObject(inQa)
    await expect(api.gameManifests.removeEntry(id, 'feed-the-monster', version)).rejects.toMatchObject(inQa)
    await expect(api.gameManifests.order(id, ['feed-the-monster'], version)).rejects.toMatchObject(inQa)
    await expect(api.gameManifests.pin(id, 'feed-the-monster', 'engine', 'item-001', version)).rejects.toMatchObject(inQa)
    await expect(api.gameManifests.addEntry(id, 'word-garden', version)).rejects.toMatchObject(inQa)
    await expect(api.gameManifests.remove(id, version)).rejects.toMatchObject(inQa)
    expect(await api.gameManifests.get(id)).toMatchObject({ version, state: 'qa', name: 'Haitian Creole' })
  })

  it('keeps a manifest in Production when it is changed', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const { id } = await languageManifest(api, 'en')
    await expect(api.gameManifests.update(id, { name: 'English (all)' }, 1)).resolves.toMatchObject({ state: 'production', version: 2 })
  })

  describe('promote and move back', () => {
    const FTM_RULES = { note: '', rules: [{ key: 'letters', label: 'Letters', assetType: 'grapheme' as const, filter: {}, minCount: 3, allMustPass: false, validations: [] }], baseRevision: null }

    it('promotes a manifest in Development to QA and moves it back, keeping its version', async () => {
      const { api } = createMockApi({ signedInAs: 'user' })
      await api.gameManifests.list()
      const study = await api.gameManifests.create({ purpose: 'study', langCode: 'en', name: 'Study' })
      const withGame = await api.gameManifests.addEntry(study.id, 'feed-the-monster', 1)
      const promoted = await api.gameManifests.promote(study.id, withGame.version)
      expect(promoted).toMatchObject({ state: 'qa', version: withGame.version })
      expect((await api.gameManifests.list()).find((m) => m.id === study.id)?.state).toBe('qa')
      await expect(api.gameManifests.promote(study.id, promoted.version)).rejects.toMatchObject({ status: 409, code: 'MANIFEST_NOT_IN_DEVELOPMENT', details: { state: 'qa' } })
      const back = await api.gameManifests.demote(study.id, promoted.version)
      expect(back).toMatchObject({ state: 'development', version: withGame.version })
      await expect(api.gameManifests.demote(study.id, back.version)).rejects.toMatchObject({ status: 409, code: 'MANIFEST_NOT_IN_QA', details: { state: 'development' } })
    })

    it('answers promote and move back without the per-game checks, as the API does (a read has them)', async () => {
      const { api } = createMockApi({ signedInAs: 'user' })
      await api.gameManifests.list()
      const study = await api.gameManifests.create({ purpose: 'study', langCode: 'en', name: 'Study' })
      const withGame = await api.gameManifests.addEntry(study.id, 'feed-the-monster', 1)
      expect(withGame.entries.every((e) => e.check !== null)).toBe(true)
      const promoted = await api.gameManifests.promote(study.id, withGame.version)
      expect(promoted.entries).toHaveLength(1)
      expect(promoted.entries.every((e) => e.check === null)).toBe(true)
      const back = await api.gameManifests.demote(study.id, promoted.version)
      expect(back.entries.every((e) => e.check === null)).toBe(true)
      expect((await api.gameManifests.get(study.id)).entries.every((e) => e.check !== null)).toBe(true)
    })

    it('refuses in the API order: the state, then the version, then the cross-check, then nothing to promote', async () => {
      const mock = createMockApi({ signedInAs: 'admin' })
      const { api } = mock
      const english = (await api.gameManifests.list()).find((m) => m.langCode === 'en' && m.purpose === 'language')
      if (!english) throw new Error('no English manifest')
      await expect(api.gameManifests.promote(english.id, 99)).rejects.toMatchObject({ code: 'MANIFEST_NOT_IN_DEVELOPMENT', details: { state: 'production' } })
      const study = await api.gameManifests.create({ purpose: 'study', langCode: 'en', name: 'Study' })
      await expect(api.gameManifests.promote(study.id, 7)).rejects.toMatchObject({ status: 409, code: 'MANIFEST_CHANGED', details: { version: 1 } })
      await expect(api.gameManifests.promote(study.id, 1)).rejects.toMatchObject({ status: 422, code: 'NOTHING_TO_PROMOTE' })
      await api.gameManifests.addEntry(study.id, 'feed-the-monster', 1)
      await api.requirements.save({ engineSlug: 'feed-the-monster', coreSlug: null }, FTM_RULES)
      await expect(api.gameManifests.promote(study.id, 2)).rejects.toMatchObject({
        status: 409,
        code: 'CROSS_CHECK_FAILED',
        details: { games: [{ appKey: 'feed-the-monster', status: 'blocking', message: null }] },
      })
      // A game that is off is not checked: then nothing ships.
      await api.gameManifests.changeEntry(study.id, 'feed-the-monster', { enabled: false }, 2)
      await expect(api.gameManifests.promote(study.id, 3)).rejects.toMatchObject({ code: 'NOTHING_TO_PROMOTE' })
      expect((await api.gameManifests.get(study.id)).state).toBe('development')
    })

    it('lets contributors do neither (403)', async () => {
      const { api } = createMockApi({ signedInAs: 'contributor' })
      const qa = (await api.gameManifests.list()).find((m) => m.state === 'qa')
      if (!qa) throw new Error('a manifest in QA')
      await expect(api.gameManifests.demote(qa.id, qa.version)).rejects.toMatchObject({ status: 403 })
      await expect(api.gameManifests.promote(qa.id, qa.version)).rejects.toMatchObject({ status: 403 })
    })
  })
})

describe('mock content versions name the manifests that pin them (Git Issue 148)', () => {
  type Api = ReturnType<typeof createMockApi>['api']
  const pinners = async (api: Api, id: string) =>
    ((await api.content.inventory()).find((i) => i.id === id)?.pinnedBy ?? []).map((m) => `${m.langCode} ${m.name}`)
  const zip = () => new File([new Uint8Array(64)], 'pack.zip', { type: 'application/zip' })
  const png = () => new File(['png'], 'icon.png', { type: 'image/png' })
  const englishPack = (api: Api) =>
    api.uploads.uploadLanguagePack({ engineSlug: 'feed-the-monster', langCode: 'en', bookSlug: null, versionNotes: '', file: zip(), icon: png() })

  it("lists each version's manifests in the API's order (language, then its language manifest, then name), and none for a version no manifest pins", async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const study = await api.gameManifests.create({ purpose: 'study', langCode: 'en', name: 'A study' })
    await api.gameManifests.addEntry(study.id, 'feed-the-monster', study.version)
    // Feed The Monster's engine v2 (item-002) is pinned by every language manifest that lists the game.
    expect(await pinners(api, 'item-002')).toEqual(['en English', 'en A study', 'haitian-creole Haitian Creole', 'hi Hindi', 'sw Swahili'])
    const english = (await api.content.inventory()).find((i) => i.id === 'item-004')?.pinnedBy
    expect(english).toEqual([
      { id: (await englishOf(api)).id, name: 'English', langCode: 'en' },
      { id: study.id, name: 'A study', langCode: 'en' },
    ])
    // Engine v1 (item-001) and English v1 (item-003) are older versions no manifest pins.
    expect(await pinners(api, 'item-001')).toEqual([])
    expect(await pinners(api, 'item-003')).toEqual([])
  })

  it('follows a moved pin', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const english = await englishOf(api)
    await api.gameManifests.pin(english.id, 'feed-the-monster', 'engine', 'item-001', english.version)
    expect(await pinners(api, 'item-001')).toEqual(['en English'])
    expect(await pinners(api, 'item-002')).toEqual(['haitian-creole Haitian Creole', 'hi Hindi', 'sw Swahili'])
  })

  it('pins nothing to a new upload, made before the first manifest read or after it, as uploading changes no manifest', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    // Before anything has read the manifests: they are made first, as the API's start-up step makes them.
    const first = await englishPack(api)
    expect(first.pinnedBy).toEqual([])
    expect(await pinners(api, first.id)).toEqual([])
    const second = await englishPack(api)
    expect(await pinners(api, second.id)).toEqual([])
    // English still pins the version it pinned before the uploads.
    expect(await pinners(api, 'item-004')).toEqual(['en English'])
  })
})
