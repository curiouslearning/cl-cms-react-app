import type { CmsApi } from './CmsApi'
import { ROLES, type Role } from './types'
import { createHttpApi } from './http/createHttpApi'
import { createMockApi, type MockControls } from './mock/createMockApi'

export type ApiMode = 'mock' | 'http'

/** The startup configuration, taken from `import.meta.env` in `main.tsx`. */
export interface ApiEnv {
  /** `VITE_API_MODE`: `http` for the real server; anything else (or unset) selects the mock. */
  readonly VITE_API_MODE?: string | undefined
  /** `VITE_API_BASE_URL`: the CMS server origin in `http` mode; defaults to same origin. */
  readonly VITE_API_BASE_URL?: string | undefined
  /** Vite's `BASE_URL`: where static assets are served from. */
  readonly BASE_URL: string
  readonly DEV: boolean
}

export interface CreatedApi {
  readonly mode: ApiMode
  readonly api: CmsApi
  /** Mock controls, or `null` in `http` mode. */
  readonly mockControls: MockControls | null
}

export function apiMode(env: ApiEnv): ApiMode {
  return env.VITE_API_MODE === 'http' ? 'http' : 'mock'
}

const MOCK_ROLE_KEY = 'cms.mock.role'

/**
 * Remembers the mock sign-in across page reloads, like the server's session cookie does (the mock data itself resets).
 * Storage can be unavailable (private windows, blocked site data), so every access is guarded.
 */
export const mockSessionStore = {
  load(): Role | null {
    try {
      const value = window.sessionStorage.getItem(MOCK_ROLE_KEY)
      return ROLES.find((r) => r === value) ?? null
    } catch {
      return null
    }
  },
  save(role: Role | null): void {
    try {
      if (role) window.sessionStorage.setItem(MOCK_ROLE_KEY, role)
      else window.sessionStorage.removeItem(MOCK_ROLE_KEY)
    } catch {
      // Not remembering the role only means signing in again after a reload.
    }
  },
}

/** The single switch between the mock and the real server (FR-007). */
export function createApi(env: ApiEnv): CreatedApi {
  const mode = apiMode(env)
  switch (mode) {
    case 'http':
      return { mode, api: createHttpApi({ baseUrl: env.VITE_API_BASE_URL ?? '' }), mockControls: null }
    case 'mock': {
      const role = mockSessionStore.load()
      const { api, controls } = createMockApi({
        delayMs: env.DEV ? 250 : 0,
        assetBase: env.BASE_URL,
        onSessionChange: mockSessionStore.save,
        ...(role ? { signedInAs: role } : {}),
      })
      return { mode, api, mockControls: controls }
    }
    default: {
      const exhaustive: never = mode
      return exhaustive
    }
  }
}
