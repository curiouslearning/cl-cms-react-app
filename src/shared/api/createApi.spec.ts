import { NotImplementedError } from './errors'
import { apiMode, createApi } from './createApi'

const env = { BASE_URL: '/', DEV: false }

describe('createApi', () => {
  it('uses the mock unless VITE_API_MODE is http', () => {
    expect(apiMode(env)).toBe('mock')
    expect(apiMode({ ...env, VITE_API_MODE: 'something-else' })).toBe('mock')
    expect(apiMode({ ...env, VITE_API_MODE: 'http' })).toBe('http')
  })

  it('returns a working mock with controls', async () => {
    const created = createApi(env)
    expect(created.mode).toBe('mock')
    expect(created.mockControls).not.toBeNull()
    await expect(created.api.session.getSession()).resolves.toEqual({ configured: true, user: null })
  })

  it('returns the HTTP client, which redirects to Google sign-in on the server', async () => {
    const created = createApi({ ...env, VITE_API_MODE: 'http', VITE_API_BASE_URL: 'https://cms.example.org' })
    expect(created.mockControls).toBeNull()
    expect(created.api.session.signIn).toEqual({ kind: 'redirect', url: 'https://cms.example.org/admin/auth/login' })
    expect(created.api.content.iconUrl('a b')).toBe('https://cms.example.org/api/content/icon/a%20b')
    await expect(created.api.languages.list()).rejects.toBeInstanceOf(NotImplementedError)
  })
})
