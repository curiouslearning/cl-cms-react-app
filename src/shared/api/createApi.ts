import type { CmsApi } from './CmsApi'
import { ROLES, type Role } from './types'
import type { MockControls } from './mock/createMockApi'
import type { MockProvider } from './mock/db'

export type ApiMode = 'mock' | 'http'

/** The startup configuration: the part of `import.meta.env` (typed in `src/vite-env.d.ts`) that `main.tsx` passes. */
export type ApiEnv = Pick<ImportMetaEnv, 'VITE_API_MODE' | 'VITE_API_BASE_URL' | 'BASE_URL' | 'DEV'>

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

const MOCK_PROVIDER_KEY = 'cms.mock.provider'

/**
 * Remembers the mock's sign-in provider for the tab (spec 010, FR-010): `cmsMock.setProvider('firebase')` then a reload
 * shows Google sign-in. Guarded like the role store.
 */
export const mockProviderStore = {
  load(): MockProvider | null {
    try {
      const value = window.sessionStorage.getItem(MOCK_PROVIDER_KEY)
      return value === 'mock' || value === 'firebase' ? value : null
    } catch {
      return null
    }
  },
  save(provider: MockProvider): void {
    try {
      window.sessionStorage.setItem(MOCK_PROVIDER_KEY, provider)
    } catch {
      // Not remembering it only means switching again after a reload.
    }
  },
}

/** `VITE_API_BASE_URL` without a trailing slash: `https://api.example.org/` and `https://api.example.org` mean the same. */
function apiBaseUrl(env: ApiEnv): string {
  return (env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
}

/**
 * The single switch between the mock and the real server (FR-007). Each implementation is imported on demand, so
 * neither sits in the entry chunk (spec 004, research §R2): the browser downloads only the one in use.
 */
export async function createApi(env: ApiEnv): Promise<CreatedApi> {
  const mode = apiMode(env)
  switch (mode) {
    case 'http': {
      const { createHttpApi } = await import('./http/createHttpApi')
      return { mode, api: createHttpApi({ baseUrl: apiBaseUrl(env) }), mockControls: null }
    }
    case 'mock': {
      const { createMockApi } = await import('./mock/createMockApi')
      const role = mockSessionStore.load()
      // Only the development server, where `cmsMock` is exposed, honours a switched provider: a deployed mock-mode
      // build keeps the role picker whatever the tab's storage holds (spec 010, T013).
      const provider = env.DEV ? mockProviderStore.load() : null
      const { api, controls } = createMockApi({
        delayMs: env.DEV ? 250 : 0,
        assetBase: env.BASE_URL,
        // Launch addresses point at the configured API in mock mode too (spec 008, research R3).
        apiBaseUrl: apiBaseUrl(env),
        onSessionChange: mockSessionStore.save,
        onProviderChange: mockProviderStore.save,
        ...(role ? { signedInAs: role } : {}),
        ...(provider ? { provider } : {}),
      })
      return { mode, api, mockControls: controls }
    }
    default: {
      const exhaustive: never = mode
      return exhaustive
    }
  }
}
