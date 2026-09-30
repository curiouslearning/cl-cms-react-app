import type { CmsApi } from './CmsApi'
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

/** The single switch between the mock and the real server (FR-007). */
export function createApi(env: ApiEnv): CreatedApi {
  const mode = apiMode(env)
  switch (mode) {
    case 'http':
      return { mode, api: createHttpApi({ baseUrl: env.VITE_API_BASE_URL ?? '' }), mockControls: null }
    case 'mock': {
      const { api, controls } = createMockApi({ delayMs: env.DEV ? 250 : 0, assetBase: env.BASE_URL })
      return { mode, api, mockControls: controls }
    }
    default: {
      const exhaustive: never = mode
      return exhaustive
    }
  }
}
