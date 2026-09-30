import type { CmsApi } from '../CmsApi'
import { NotImplementedError } from '../errors'
import type { Role } from '../types'
import { mockContent, mockLanguages, mockSession, mockSlugs, mockUploads } from './catalog'
import { createDb, type MockDb } from './db'
import { MockRuntime, type MockRuntimeOptions } from './runtime'
import { defaultSeed } from './seed'

export interface MockApiOptions extends Partial<MockRuntimeOptions> {
  /** Start from this data instead of the default seed (it is copied). */
  readonly seed?: MockDb
  /** Start signed in with this role. */
  readonly signedInAs?: Role
}

/** Handles for tests and manual QA (exposed as `window.cmsMock` in dev). */
export interface MockControls {
  /** Makes the next API call fail with this message. */
  failNext(message: string): void
  /** Ends the session: the next call rejects with `SessionExpiredError`. */
  expireSession(): void
  signInAs(role: Role): void
  /** Restores the seed data and signs out. */
  reset(): void
  /** Live database, for assertions in tests. */
  readonly db: MockDb
}

const DEFAULTS: MockRuntimeOptions = {
  delayMs: 0,
  now: () => new Date(),
  publishMs: 3000,
  rebuildMs: 1500,
  assetBase: '/',
}

const pending = (operation: string) => () => Promise.reject(new NotImplementedError(operation))

export function createMockApi(options: MockApiOptions = {}): { api: CmsApi; controls: MockControls } {
  const { seed = defaultSeed(), signedInAs, ...runtimeOptions } = options
  const rt = new MockRuntime(createDb(seed), { ...DEFAULTS, ...runtimeOptions })
  if (signedInAs) rt.signInAs(signedInAs)

  const api: CmsApi = {
    session: mockSession(rt),
    languages: mockLanguages(rt),
    content: mockContent(rt),
    slugs: mockSlugs(rt),
    uploads: mockUploads(rt),
    manifests: {
      list: pending('manifests.list'),
      get: pending('manifests.get'),
      create: pending('manifests.create'),
      update: pending('manifests.update'),
      remove: pending('manifests.remove'),
      validate: pending('manifests.validate'),
      publicUrl: (id) => `/api/manifests/${encodeURIComponent(id)}`,
    },
    publish: {
      status: pending('publish.status'),
      changes: pending('publish.changes'),
      rebuild: pending('publish.rebuild'),
      publish: pending('publish.publish'),
    },
    tokens: {
      listOwn: pending('tokens.listOwn'),
      listAll: pending('tokens.listAll'),
      create: pending('tokens.create'),
      removeOwn: pending('tokens.removeOwn'),
      removeAny: pending('tokens.removeAny'),
    },
    users: {
      list: pending('users.list'),
      add: pending('users.add'),
      update: pending('users.update'),
      remove: pending('users.remove'),
    },
  }

  const controls: MockControls = {
    failNext: (message) => rt.failNext(message),
    expireSession: () => rt.expireSession(),
    signInAs: (role) => {
      rt.signInAs(role)
    },
    reset: () => {
      rt.db = createDb(seed)
    },
    get db() {
      return rt.db
    },
  }

  return { api, controls }
}
