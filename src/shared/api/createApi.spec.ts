import { apiMode, createApi, mockProviderStore, mockSessionStore, type ApiEnv } from './createApi'
import { APP_SEED_IDS } from './mock/seed'

// Typed like import.meta.env (src/vite-env.d.ts), so a renamed or mistyped setting fails the type check.
const env: ApiEnv = { BASE_URL: '/', DEV: false }

describe('createApi', () => {
  it('uses the mock unless VITE_API_MODE is http', () => {
    expect(apiMode(env)).toBe('mock')
    expect(apiMode({ ...env, VITE_API_MODE: 'something-else' })).toBe('mock')
    expect(apiMode({ ...env, VITE_API_MODE: 'http' })).toBe('http')
  })

  it('loads the data layer on demand, so neither implementation is in the entry chunk (spec 004, T003)', () => {
    // Async: the mock or the HTTP client is imported only once the mode is known.
    expect(createApi(env)).toBeInstanceOf(Promise)
  })

  it('returns a working mock with controls', async () => {
    const created = await createApi(env)
    expect(created.mode).toBe('mock')
    expect(created.mockControls).not.toBeNull()
    await expect(created.api.session.getSession()).resolves.toEqual({ configured: true, user: null })
  })

  it('returns the HTTP client for the configured API origin', async () => {
    const created = await createApi({ ...env, VITE_API_MODE: 'http', VITE_API_BASE_URL: 'https://cms.example.org' })
    expect(created.mode).toBe('http')
    expect(created.mockControls).toBeNull()
    // Until a session answer names the provider, sign-in is the role picker (spec 010: Google needs the server's settings).
    expect(created.api.session.signIn.kind).toBe('mock')
    expect(created.api.content.iconUrl('i1')).toBe('https://cms.example.org/api/content-items/i1/icon')
  })

  describe('same origin: an empty or absent VITE_API_BASE_URL (spec 010, T020; Hosting rewrite)', () => {
    afterEach(() => jest.restoreAllMocks())

    it.each([
      ['empty', ''],
      ['absent', undefined],
    ])('makes every request and every built URL relative /api/... when it is %s', async (_name, base) => {
      const urls: string[] = []
      const preview = { title: 'P', channel: 'development', orientation: 'portrait', entryUrl: '/api/previews/tok/?cr_lang=sw' }
      jest.spyOn(window, 'fetch').mockImplementation((input: RequestInfo | URL) => {
        const url = String(input)
        urls.push(url)
        const body = url.endsWith('/previews') ? preview : url.startsWith('/api/me') ? { authenticated: false, provider: 'mock', user: null } : {}
        return Promise.resolve(new Response(JSON.stringify(body), { status: url.endsWith('/previews') ? 201 : 200 }))
      })
      const { api } = await createApi({ ...env, VITE_API_MODE: 'http', ...(base === undefined ? {} : { VITE_API_BASE_URL: base }) })
      await api.session.getSession()
      const info = await api.content.previewInfo('i1')
      await api.uploads
        .uploadEngine({ engineSlug: 'wg', file: new File(['z'], 'e.zip'), versionNotes: '', meta: null })
        .catch(() => undefined)
      expect(urls).toEqual(['/api/me', '/api/content-items/i1/previews', '/api/previews/tok/?cr_lang=sw', expect.stringMatching(/^\/api\//)])
      expect(info.entryUrl).toBe('/api/previews/tok/?cr_lang=sw')
      expect(api.content.iconUrl('i1')).toBe('/api/content-items/i1/icon')
      expect(api.graphemes.imageUrl('g1')).toBe('/api/graphemes/g1/image')
      expect(api.graphemes.soundAudioUrl('g1', 's1')).toBe('/api/graphemes/g1/sounds/s1/audio')
      expect(api.words.audioUrl('w1')).toBe('/api/words/w1/audio')
    })
  })

  it.each(['https://cms.example.org/', 'https://cms.example.org//'])(
    'drops a trailing slash from VITE_API_BASE_URL (%s), so paths never start with //',
    async (base) => {
      const created = await createApi({ ...env, VITE_API_MODE: 'http', VITE_API_BASE_URL: base })
      expect(created.api.content.iconUrl('i1')).toBe('https://cms.example.org/api/content-items/i1/icon')
    },
  )

  it('points the mock’s public content addresses at the configured API too (spec 008, research R3)', async () => {
    const created = await createApi({ ...env, VITE_API_BASE_URL: 'https://api.example.org/' })
    created.mockControls?.signInAs('user')
    const [content] = await created.api.appContents.list(APP_SEED_IDS.ftm)
    expect(content?.publicUrl).toMatch(/^https:\/\/api\.example\.org\/api\/public\/contents\//)
  })

  it('keeps the mock sign-in across page loads, but not the data', async () => {
    window.sessionStorage.clear()
    const first = await createApi(env)
    if (first.api.session.signIn.kind !== 'mock') throw new Error('expected mock sign-in')
    await first.api.session.signIn.signInAs('user')
    await first.api.languages.remove('zu')
    expect(mockSessionStore.load()).toBe('user')

    const reloaded = await createApi(env)
    expect((await reloaded.api.session.getSession()).user?.role).toBe('user')
    expect((await reloaded.api.languages.list()).map((l) => l.code)).toContain('zu')
    await reloaded.api.session.signOut()
    expect(mockSessionStore.load()).toBeNull()
  })

  it('keeps the mock’s Firebase provider across page loads in the tab on the development server (spec 010, US4 scenario 1)', async () => {
    window.sessionStorage.clear()
    const dev: ApiEnv = { ...env, DEV: true }
    const first = await createApi(dev)
    expect(first.api.session.signIn.kind).toBe('mock')
    first.mockControls?.setProvider('firebase')
    expect(mockProviderStore.load()).toBe('firebase')

    const reloaded = await createApi(dev)
    expect(reloaded.api.session.signIn.kind).toBe('google')
    reloaded.mockControls?.setProvider('mock')
    expect((await createApi(dev)).api.session.signIn.kind).toBe('mock')
    window.sessionStorage.clear()
  })

  it('keeps the role picker in a deployed mock-mode build whatever the tab stored (spec 010, T013)', async () => {
    window.sessionStorage.setItem('cms.mock.provider', 'firebase')
    expect((await createApi({ ...env, DEV: false })).api.session.signIn.kind).toBe('mock')
    window.sessionStorage.clear()
  })

  it('ignores an unknown stored provider', () => {
    window.sessionStorage.setItem('cms.mock.provider', 'saml')
    expect(mockProviderStore.load()).toBeNull()
    window.sessionStorage.clear()
  })

  it('ignores unknown stored roles', () => {
    window.sessionStorage.setItem('cms.mock.role', 'superuser')
    expect(mockSessionStore.load()).toBeNull()
    window.sessionStorage.clear()
  })
})
