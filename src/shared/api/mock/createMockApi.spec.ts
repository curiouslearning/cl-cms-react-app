import { ApiError, NetworkError, SessionExpiredError } from '../errors'
import { createMockApi } from './createMockApi'

const zip = (size = 2048) => new File([new Uint8Array(size)], 'pack.zip', { type: 'application/zip' })

describe('mock API: session', () => {
  it('starts signed out and signs in as a role', async () => {
    const { api } = createMockApi()
    expect(await api.session.getSession()).toEqual({ configured: true, user: null })
    if (api.session.signIn.kind !== 'mock') throw new Error('expected mock sign-in')
    const session = await api.session.signIn.signInAs('contributor')
    expect(session.user).toMatchObject({ email: 'contributor@curiouslearning.org', role: 'contributor' })
    await api.session.signOut()
    expect((await api.session.getSession()).user).toBeNull()
  })

  describe('Google sign-in through the Firebase provider (spec 010, US4)', () => {
    const googleOf = (api: ReturnType<typeof createMockApi>['api']) => {
      const method = api.session.signIn
      if (method.kind !== 'google') throw new Error('expected Google sign-in')
      return method
    }

    it('offers the role picker by default and Google once switched to the Firebase provider (scenario 1)', () => {
      const { api, controls } = createMockApi()
      expect(api.session.signIn.kind).toBe('mock')
      controls.setProvider('firebase')
      expect(api.session.signIn.kind).toBe('google')
      controls.setProvider('mock')
      expect(api.session.signIn.kind).toBe('mock')
    })

    it('reports the provider switch, so it can be remembered', () => {
      const onProviderChange = jest.fn()
      const { controls } = createMockApi({ onProviderChange })
      controls.setProvider('firebase')
      expect(onProviderChange).toHaveBeenCalledWith('firebase')
    })

    it('signs in as the first listed admin by default', async () => {
      const { api, controls } = createMockApi({ provider: 'firebase' })
      await expect(googleOf(api).signIn()).resolves.toMatchObject({ user: { email: 'admin@curiouslearning.org', role: 'admin' } })
      expect(controls.googleSignedIn).toBe(true)
      expect((await api.session.getSession()).user?.role).toBe('admin')
    })

    it('signs in a listed email with its listed role (scenario 2)', async () => {
      const onSessionChange = jest.fn()
      const { api, controls } = createMockApi({ provider: 'firebase', onSessionChange })
      controls.nextGoogleSignIn({ email: 'Reviewer@Partner.org' })
      await expect(googleOf(api).signIn()).resolves.toMatchObject({ user: { email: 'reviewer@partner.org', role: 'user' } })
      expect(onSessionChange).toHaveBeenCalledWith('user')
    })

    it('refuses an email that is not on the list as not allowed (scenario 3)', async () => {
      const { api, controls } = createMockApi({ provider: 'firebase' })
      controls.nextGoogleSignIn({ email: 'stranger@example.org' })
      await expect(googleOf(api).signIn()).rejects.toMatchObject({ reason: 'not-allowed', email: 'stranger@example.org', status: 403 })
      expect((await api.session.getSession()).user).toBeNull()
      expect(controls.googleSignedIn).toBe(false)
    })

    it.each(['cancelled', 'popup-blocked', 'network'] as const)('fails with a queued %s failure (scenario 4)', async (failure) => {
      const { api, controls } = createMockApi({ provider: 'firebase' })
      controls.nextGoogleSignIn({ failure })
      await expect(googleOf(api).signIn()).rejects.toMatchObject({ reason: failure })
      expect((await api.session.getSession()).user).toBeNull()
    })

    it('signing out ends the fake Google sign-in too (US3 scenario 1)', async () => {
      const { api, controls } = createMockApi({ provider: 'firebase' })
      await googleOf(api).signIn()
      await api.session.signOut()
      expect(controls.googleSignedIn).toBe(false)
      expect((await api.session.getSession()).user).toBeNull()
    })

    it('reports a server it cannot reach as a network failure', async () => {
      const { api, controls } = createMockApi({ provider: 'firebase' })
      controls.failNextNetwork()
      await expect(googleOf(api).signIn()).rejects.toMatchObject({ reason: 'network' })
    })
  })

  it('rejects calls with SessionExpiredError once the session is expired', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    controls.expireSession()
    await expect(api.languages.list()).rejects.toBeInstanceOf(SessionExpiredError)
  })

  it('fails the next call with an injected message', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    controls.failNext('Boom')
    await expect(api.languages.list()).rejects.toThrow('Boom')
    await expect(api.languages.list()).resolves.toHaveLength(6)
  })

  it('simulates one unanswered request (FR-003)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    controls.failNextNetwork()
    await expect(api.languages.list()).rejects.toBeInstanceOf(NetworkError)
    await expect(api.languages.list()).resolves.toHaveLength(6)
  })

  it('simulates an unreachable server until it is back, before any session check (FR-003)', async () => {
    const { api, controls } = createMockApi()
    controls.setOffline(true)
    await expect(api.session.getSession()).rejects.toBeInstanceOf(NetworkError)
    // Signed out, yet the failure is the network one, not session expiry.
    await expect(api.languages.list()).rejects.toBeInstanceOf(NetworkError)
    controls.setOffline(false)
    await expect(api.session.getSession()).resolves.toEqual({ configured: true, user: null })
  })

  it('refuses edits from contributors', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    await expect(api.content.promote('item-002')).rejects.toMatchObject({ status: 403 })
  })
})

describe('mock API: languages', () => {
  it('lists languages with game counts', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const langs = await api.languages.listWithCounts()
    expect(langs.map((l) => l.code)).toEqual(['bn', 'en', 'haitian-creole', 'hi', 'sw', 'zu'])
    expect(langs.find((l) => l.code === 'zu')).toMatchObject({ gamesInProduction: 0, gamesInDevelopment: 0 })
  })

  it('filters by status, refuses an unknown one, and derives transitions and counts', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const pickable = await api.languages.list({ status: ['draft', 'active'] })
    expect(pickable.map((l) => l.code)).toEqual(['en', 'haitian-creole', 'hi', 'sw', 'zu'])
    expect((await api.languages.list({ status: ['retired'] })).map((l) => l.code)).toEqual(['bn'])
    // @ts-expect-error an unknown status is what the API answers 400 to
    await expect(api.languages.list({ status: ['gone'] })).rejects.toMatchObject({ status: 400 })
    const all = await api.languages.list()
    expect(all.find((l) => l.code === 'bn')).toMatchObject({ status: 'retired', allowedTransitions: ['active'], script: 'Bengali' })
    expect(all.find((l) => l.code === 'zu')).toMatchObject({ status: 'draft', allowedTransitions: ['active', 'retired'] })
    expect(all.find((l) => l.code === 'en')?.counts.words).toBeGreaterThan(0)
  })

  it('creates languages as draft with Latin and ltr unless told, and refuses unknown keys and values', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const base = { displayName: 'Yoruba', displayNameNative: '', description: '' }
    await api.languages.create({ code: 'yo', ...base })
    await api.languages.create({ code: 'ur', ...base, script: 'Arabic', direction: 'rtl' })
    const all = await api.languages.list()
    expect(all.find((l) => l.code === 'yo')).toMatchObject({ status: 'draft', script: 'Latin', direction: 'ltr' })
    expect(all.find((l) => l.code === 'ur')).toMatchObject({ script: 'Arabic', direction: 'rtl' })
    await expect(api.languages.create({ code: 'xx', ...base, status: 'active' } as never)).rejects.toMatchObject({ status: 400 })
    await expect(api.languages.update('yo', { ...base, status: 'active' } as never)).rejects.toMatchObject({ status: 400 })
    await expect(api.languages.create({ code: 'xx', ...base, script: 'Cyrillic' as never })).rejects.toMatchObject({ status: 400 })
    await api.languages.update('yo', { ...base, script: 'Bengali' })
    expect((await api.languages.list()).find((l) => l.code === 'yo')).toMatchObject({ script: 'Bengali', direction: 'ltr' })
  })

  it('serves the language state config, from which the transitions derive', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const config = await api.stateMachines.get('/api/languages/_states')
    expect(config.initial).toBe('draft')
    expect(config.states.map((s) => [s.value, s.label, s.pickable])).toEqual([
      ['draft', 'In setup', true],
      ['active', 'Active', true],
      ['retired', 'Retired', false],
    ])
    expect(config.transitions.find((t) => t.from === 'active' && t.to === 'retired')).toMatchObject({ label: 'Retire', confirm: expect.stringContaining('retired, not deleted') })
    await expect(api.stateMachines.get('/api/nothing/_states')).rejects.toMatchObject({ status: 404 })
    const all = await api.languages.list()
    for (const language of all) {
      const fromConfig = config.transitions.filter((t) => t.from === language.status).map((t) => t.to)
      expect(language.allowedTransitions).toEqual(fromConfig)
    }
  })

  it('moves a language along the allowed transitions only, as an editor', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.languages.setStatus('zu', 'active')).resolves.toMatchObject({ status: 'active', allowedTransitions: ['draft', 'retired'] })
    await expect(api.languages.setStatus('zu', 'retired')).resolves.toMatchObject({ status: 'retired', allowedTransitions: ['active'] })
    await expect(api.languages.setStatus('zu', 'draft')).rejects.toMatchObject({
      status: 409,
      code: 'INVALID_TRANSITION',
      message: 'Cannot change language "zu" from retired to draft',
      details: { from: 'retired', to: 'draft', allowed: ['active'] },
    })
    await expect(api.languages.setStatus('zu', 'retired')).rejects.toMatchObject({ status: 409 })
    await expect(api.languages.setStatus('xx', 'active')).rejects.toMatchObject({ status: 404 })
    // @ts-expect-error the API answers 400 to an unknown status
    await expect(api.languages.setStatus('zu', 'gone')).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' })
    const contributor = createMockApi({ signedInAs: 'contributor' })
    await expect(contributor.api.languages.setStatus('zu', 'active')).rejects.toMatchObject({ status: 403 })
  })

  it('seeds a draft language from the English template, idempotently', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const english = controls.db.words.filter((w) => w.languageCode === 'en')
    expect(english.length).toBeGreaterThan(0)
    const first = await api.languages.seedFromTemplate('zu')
    expect(first.words).toBe(english.length)
    const zulu = controls.db.words.filter((w) => w.languageCode === 'zu')
    expect(zulu[0]).toMatchObject({ gloss: zulu[0]?.text, segments: [], audio: null })
    expect(zulu.every((w) => w.tags.includes('template'))).toBe(true)
    await expect(api.languages.seedFromTemplate('zu')).resolves.toEqual({ words: 0, sentences: 0 })
    expect((await api.languages.list()).find((l) => l.code === 'zu')?.counts.words).toBe(english.length)
  })

  it('refuses to seed a language that is not in setup (409) or unknown (404), and seeds nothing for English', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.languages.seedFromTemplate('sw')).rejects.toMatchObject({ status: 409, message: 'Language "sw" is not in setup' })
    await expect(api.languages.seedFromTemplate('xx')).rejects.toMatchObject({ status: 404 })
    await api.languages.setStatus('en', 'draft')
    await expect(api.languages.seedFromTemplate('en')).resolves.toEqual({ words: 0, sentences: 0 })
  })

  it('refuses a retired language for a new language manifest or a changed manifest language, not for existing ones', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const draft = { type: 'language' as const, name: 'Bengali', langCode: 'bn', displayName: 'Bengali', displayNameNative: 'বাংলা', description: '', enabled: true, entries: [] }
    await expect(api.manifests.create(draft)).rejects.toMatchObject({ status: 409, message: 'Language "bn" is retired' })
    const existing = controls.db.manifests.find((m) => m.type === 'language')
    expect(existing).toBeDefined()
    if (!existing) return
    await api.languages.setStatus(existing.langCode ?? '', 'retired')
    await expect(api.manifests.update(existing.id, { ...existing, name: 'Renamed' })).resolves.toBeDefined()
    await expect(api.manifests.update(existing.id, { ...existing, langCode: 'bn', entries: [] })).rejects.toMatchObject({ status: 409 })
  })

  it('creates, updates and deletes a language', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await api.languages.create({ code: ' YO ', displayName: 'Yoruba', displayNameNative: '', description: '' })
    expect((await api.languages.list()).find((l) => l.code === 'yo')).toMatchObject({ displayNameNative: 'Yoruba' })
    await api.languages.update('yo', { displayName: 'Yoruba', displayNameNative: 'Èdè Yorùbá', description: 'West Africa' })
    expect((await api.languages.list()).find((l) => l.code === 'yo')).toMatchObject({ displayNameNative: 'Èdè Yorùbá' })
    await api.languages.remove('yo')
    expect((await api.languages.list()).some((l) => l.code === 'yo')).toBe(false)
  })

  it('rejects duplicates, bad codes and deleting a language that has content', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const input = { displayName: 'X', displayNameNative: '', description: '' }
    await expect(api.languages.create({ code: 'en', ...input })).rejects.toThrow('already exists')
    await expect(api.languages.create({ code: 'no spaces', ...input })).rejects.toThrow('lowercase')
    await expect(api.languages.remove('en')).rejects.toThrow('cannot be deleted')
  })

  it('refuses (409) to delete a language that an app content uses (spec 008)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const seeded = await api.appContents.get('40000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001')
    await api.appContents.create('40000000-0000-4000-8000-000000000001', { name: 'Zulu', langCode: 'zu', data: seeded.data })
    await expect(api.languages.remove('zu')).rejects.toMatchObject({
      status: 409,
      message: 'Language "zu" is used by 1 app content and cannot be deleted; retire it instead',
    })
  })
})

describe('mock API: content', () => {
  it('lists the inventory newest first with engine titles', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const items = await api.content.inventory()
    expect(items).toHaveLength(19)
    expect((items[0]?.createdAt ?? '') >= (items[1]?.createdAt ?? '')).toBe(true)
    expect(items.find((i) => i.id === 'item-001')).toMatchObject({ engineTitle: 'Feed The Monster', kind: 'engine' })
  })

  it('promotes a development item', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await api.content.promote('item-002')
    expect((await api.content.inventory()).find((i) => i.id === 'item-002')?.status).toBe('production')
  })

  it('previews and then applies a cascading demotion of an engine', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const engine = (await api.content.inventory()).find((i) => i.kind === 'engine' && i.engineSlug === 'word-garden')
    if (!engine) throw new Error('seed changed')
    const preview = await api.content.previewDemote(engine.id)
    expect(preview.map((r) => `${r.kind}:${r.bookSlug ?? ''}:${r.langCode ?? ''}`).sort()).toEqual([
      'core:the-fox:',
      'lang:the-fox:en',
      'lang:the-fox:sw',
    ])
    expect((await api.content.inventory()).find((i) => i.id === engine.id)?.status).toBe('production')
    const cascaded = await api.content.demote(engine.id)
    expect(cascaded).toHaveLength(3)
    const after = await api.content.inventory()
    expect(after.filter((i) => i.engineSlug === 'word-garden' && i.status === 'production')).toHaveLength(0)
  })

  it('refuses to demote a development item', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.content.demote('item-002')).rejects.toThrow('not in production')
  })

  it('saves trimmed notes and orientation', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    expect(await api.content.updateNotes('item-001', '  Stable  ')).toBe('Stable')
    expect(await api.content.setOrientation('feed-the-monster', 'landscape')).toBe('landscape')
    expect((await api.content.engines()).find((e) => e.slug === 'feed-the-monster')?.orientation).toBe('landscape')
  })

  it('describes a language pack preview and refuses other kinds', async () => {
    const { api } = createMockApi({ signedInAs: 'user', assetBase: '/cms/' })
    const info = await api.content.previewInfo('item-003')
    expect(info).toMatchObject({ title: 'Feed The Monster — en', channel: 'production', orientation: 'portrait' })
    expect(info.entryUrl.startsWith('/cms/mock-preview.html?')).toBe(true)
    await expect(api.content.previewInfo('item-001')).rejects.toThrow('only available for language packs')
  })

  it('returns an image URL for icons', () => {
    const { api } = createMockApi()
    expect(api.content.iconUrl('item-003')).toMatch(/^data:image\/svg\+xml,/)
  })
})

describe('mock API: v2 editor actions (spec 023)', () => {
  it('saves whether an engine can be played offline, and refuses contributors', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    expect((await api.content.engines()).find((e) => e.slug === 'feed-the-monster')?.cacheable).toBe(true)
    expect(await api.content.setCacheable('feed-the-monster', false)).toBe(false)
    expect((await api.content.engines()).find((e) => e.slug === 'feed-the-monster')?.cacheable).toBe(false)
    const contributor = createMockApi({ signedInAs: 'contributor' }).api
    await expect(contributor.content.setCacheable('feed-the-monster', false)).rejects.toMatchObject({ status: 403 })
    await expect(api.content.setCacheable('nope', false)).rejects.toMatchObject({ status: 404 })
  })

  it('deletes a version the live revision does not use', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    await expect(api.content.deleteVersion('item-002')).resolves.toEqual({ kind: 'deleted' })
    expect(controls.db.items.some((i) => i.id === 'item-002')).toBe(false)
  })

  it('refuses a live version with VERSION_IS_LIVE unless forced, then says to publish again', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const error: unknown = await api.content.deleteVersion('item-001').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, code: 'VERSION_IS_LIVE', details: { liveRevision: 3 } })
    expect(controls.db.items.some((i) => i.id === 'item-001')).toBe(true)
    const result = await api.content.deleteVersion('item-001', { force: true })
    expect(result).toEqual({ kind: 'deleted-live', message: expect.stringContaining('Publish again') })
    expect(controls.db.items.some((i) => i.id === 'item-001')).toBe(false)
    // T015: the mock's live set no longer names a version that is gone.
    expect(controls.db.revisions.liveItemIds).not.toContain('item-001')
  })

  it('refuses contributors (403) and unknown versions (404)', async () => {
    await expect(createMockApi({ signedInAs: 'contributor' }).api.content.deleteVersion('item-002')).rejects.toMatchObject({ status: 403 })
    await expect(createMockApi({ signedInAs: 'user' }).api.content.deleteVersion('nope')).rejects.toMatchObject({ status: 404 })
  })

  it('makes the newest version of every slot live on publish', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    await api.revisions.publish()
    // Feed The Monster's engine v2 (item-002) replaces v1 (item-001) as the live runtime.
    expect(controls.db.revisions.liveItemIds).toContain('item-002')
    expect(controls.db.revisions.liveItemIds).not.toContain('item-001')
    await expect(api.content.deleteVersion('item-001')).resolves.toEqual({ kind: 'deleted' })
    await expect(api.content.deleteVersion('item-002')).rejects.toMatchObject({ code: 'VERSION_IS_LIVE', details: { liveRevision: 4 } })
  })
})

describe('mock API: slugs and uploads', () => {
  it('reserves an engine slug, rejecting duplicates and bad slugs', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    await api.slugs.reserveEngine('math-race')
    expect((await api.slugs.engines()).find((e) => e.slug === 'math-race')).toEqual({
      slug: 'math-race',
      initialized: false,
      engine: null,
    })
    await expect(api.slugs.reserveEngine('math-race')).rejects.toMatchObject({ status: 409 })
    await expect(api.slugs.reserveEngine('Math Race')).rejects.toBeInstanceOf(ApiError)
  })

  it('reserves core slugs only for initialized core-level engines', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await api.slugs.reserveCore('word-garden', 'river')
    expect(await api.slugs.cores()).toContainEqual({ engineSlug: 'word-garden', slug: 'river' })
    await expect(api.slugs.reserveCore('feed-the-monster', 'x')).rejects.toThrow('no core level')
    await expect(api.slugs.reserveCore('number-hop', 'x')).rejects.toThrow('not initialized')
  })

  it('initializes an engine on its first upload and requires its metadata', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    await expect(api.uploads.uploadEngine({ engineSlug: 'number-hop', file: zip(), versionNotes: '', meta: null })).rejects.toThrow(
      'required on the first upload',
    )
    const { item, requirements } = await api.uploads.uploadEngine({
      engineSlug: 'number-hop',
      file: zip(4096),
      versionNotes: ' first ',
      meta: { title: 'Number Hop', urlTemplate: 'https://x/?cr_lang={lang}', hasCoreLevel: false, orientation: 'auto' },
    })
    expect(item).toMatchObject({ kind: 'engine', version: 1, status: 'development', size: 4096, versionNotes: 'first' })
    // The mock doesn't open ZIPs (POC, CLT-129).
    expect(requirements).toEqual({ outcome: 'none' })
    expect((await api.slugs.engines()).find((e) => e.slug === 'number-hop')?.initialized).toBe(true)
  })

  it('stops contributors from changing an existing engine configuration', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const meta = { title: 'X', urlTemplate: 'u', hasCoreLevel: false, orientation: 'portrait' as const }
    await expect(api.uploads.uploadEngine({ engineSlug: 'feed-the-monster', file: zip(), versionNotes: '', meta })).rejects.toMatchObject({
      status: 403,
    })
    const { item } = await api.uploads.uploadEngine({ engineSlug: 'feed-the-monster', file: zip(), versionNotes: '', meta: null })
    expect(item.version).toBe(3)
  })

  it('uploads core content and language packs with the server rules', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const { item: core } = await api.uploads.uploadCore({ engineSlug: 'story-reader', bookSlug: 'moon-song', bookTitle: 'Moon Song', versionNotes: '', file: zip() })
    expect(core).toMatchObject({ kind: 'core', bookTitle: 'Moon Song', version: 1 })

    const base = { versionNotes: '', file: zip(), icon: new File(['png'], 'icon.png', { type: 'image/png' }) }
    await expect(api.uploads.uploadLanguagePack({ ...base, engineSlug: 'story-reader', langCode: 'en', bookSlug: null })).rejects.toThrow(
      'requires a core slug',
    )
    await expect(api.uploads.uploadLanguagePack({ ...base, engineSlug: 'feed-the-monster', langCode: 'xx', bookSlug: null })).rejects.toThrow(
      'Unknown language',
    )
    const lang = await api.uploads.uploadLanguagePack({ ...base, engineSlug: 'story-reader', langCode: 'sw', bookSlug: 'moon-song' })
    expect(lang).toMatchObject({ kind: 'lang', languageDisplayName: 'Swahili', status: 'development' })

    const allDev = controls.db.manifests.find((m) => m.name === 'all-development')
    expect(allDev?.entries).toContainEqual(expect.objectContaining({ engineSlug: 'story-reader', bookSlug: 'moon-song', langCode: 'sw' }))
  })

  it('bumps the CMS revision on every mutation', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const before = controls.db.delivery.cmsRevision
    await api.content.promote('item-002')
    expect(controls.db.delivery.cmsRevision).toBe(before + 1)
  })
})
