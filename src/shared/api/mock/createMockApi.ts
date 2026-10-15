import type { CmsApi } from '../CmsApi'
import type { Role } from '../types'
import { mockAppContents, mockApps, mockSchemaFetcher } from './apps'
import { mockContent, mockLanguages, mockSession, mockSlugs, mockUploads } from './catalog'
import { mockManifests, mockPublish, mockTokens, mockUsers } from './curation'
import { createDb, type MockDb } from './db'
import { mockGraphemes, mockPhonemes, mockWords } from './lexicon'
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
  /** Makes the next API call fail as if the server could not be reached (`NetworkError`). */
  failNextNetwork(): void
  /** While `true`, every API call fails with `NetworkError`, as if the server were down. */
  setOffline(offline: boolean): void
  /** Makes the next publish to the PUBLIC bucket fail with this message. */
  failNextPublish(message: string): void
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
  apiBaseUrl: '',
  fetchSchema: mockSchemaFetcher,
  onSessionChange: () => undefined,
}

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
    manifests: mockManifests(rt),
    publish: mockPublish(rt),
    tokens: mockTokens(rt),
    users: mockUsers(rt),
    graphemes: mockGraphemes(rt),
    phonemes: mockPhonemes(rt),
    words: mockWords(rt),
    apps: mockApps(rt),
    appContents: mockAppContents(rt),
  }

  const controls: MockControls = {
    failNext: (message) => rt.failNext(message),
    failNextNetwork: () => rt.failNextNetwork(),
    setOffline: (offline) => rt.setOffline(offline),
    failNextPublish: (message) => {
      rt.db.delivery.publishFailure = message
    },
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
