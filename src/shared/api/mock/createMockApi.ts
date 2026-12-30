import type { CmsApi } from '../CmsApi'
import type { RevisionPreview, RevisionWarning, Role } from '../types'
import { mockActivityLibrary } from './activityLibrary'
import { mockAppContents, mockApps, mockSchemaFetcher } from './apps'
import { mockAuditLog } from './auditLog'
import { mockContent, mockLanguages, mockSession, mockSlugs, mockUploads } from './catalog'
import { mockStateMachines } from './stateMachines'
import { mockTokens, mockUsers } from './curation'
import { createDb, type MockDb, type MockProvider, type MockRevisionFailure } from './db'
import { createFakeGoogle, type FakeGoogleOutcome } from './fakeGoogle'
import { mockGameManifests } from './gameManifests'
import { mockGroups } from './groups'
import { mockReviewAssignments } from './reviewAssignments'
import { mockHome } from './home'
import { mockLibrary } from './library'
import { mockGraphemes, mockPhonemes, mockWords } from './lexicon'
import { mockSentences, mockSyllables } from './phrases'
import { mockUiTexts } from './uiTexts'
import { MockRuntime, type MockRuntimeOptions } from './runtime'
import { createMockRequirements } from './requirements'
import { mockReview } from './review'
import { mockRevisions } from './revisions'
import { mockLanguageApps } from './languageApps'
import { mockSchemas } from './schemas'
import { defaultSeed } from './seed'
import { mockWorklist } from './worklist'

export interface MockApiOptions extends Partial<MockRuntimeOptions> {
  /** Start from this data instead of the default seed (it is copied). */
  readonly seed?: MockDb
  /** Start signed in with this role. */
  readonly signedInAs?: Role
  /** The sign-in the mock reports (spec 010); default: the seed's (`mock`, the role picker). */
  readonly provider?: MockProvider
}

/** Handles for tests and manual QA (exposed as `window.cmsMock` in dev). */
export interface MockControls {
  /** Makes the next API call fail with this message. */
  failNext(message: string): void
  /** Makes the next API call fail as if the server could not be reached (`NetworkError`). */
  failNextNetwork(): void
  /** While `true`, every API call fails with `NetworkError`, as if the server were down. */
  setOffline(offline: boolean): void
  /**
   * Spec 021: the next v2 publish (`revisions.publish`), or rollback (spec 025), is refused with this error (it takes a
   * revision number where the API's does).
   */
  failNextRevision(failure: MockRevisionFailure): void
  /** Spec 021: the next published revision carries these warnings (e.g. `CDN_PURGE_FAILED`). */
  warnNextRevision(warnings: readonly RevisionWarning[]): void
  /** Spec 021: the next read of the live revision (`revisions.live`), or of the preview or history (spec 025), fails. */
  failNextRevisionsRead(message: string, read?: 'live' | 'preview' | 'list'): void
  /** Spec 025: `revisions.preview()` answers this instead of the computed preview (`null` computes it again). */
  setPreview(preview: RevisionPreview | null): void
  /** Ends the session: the next call rejects with `SessionExpiredError`. */
  expireSession(): void
  signInAs(role: Role): void
  /** Switches the reported sign-in (spec 010): `'firebase'` offers "Sign in with Google" through a fake. */
  setProvider(provider: MockProvider): void
  /** What the next fake Google sign-in does: `{ email }`, or `{ failure: 'cancelled' | 'popup-blocked' | 'network' }`. */
  nextGoogleSignIn(outcome: FakeGoogleOutcome): void
  /** Whether the fake Google sign-in is active. */
  readonly googleSignedIn: boolean
  /** Restores the seed data and signs out. */
  reset(): void
  /** Live database, for assertions in tests. */
  readonly db: MockDb
}

const DEFAULTS: MockRuntimeOptions = {
  delayMs: 0,
  now: () => new Date(),
  assetBase: '/',
  apiBaseUrl: '',
  fetchSchema: mockSchemaFetcher,
  onSessionChange: () => undefined,
  onProviderChange: () => undefined,
}

export function createMockApi(options: MockApiOptions = {}): { api: CmsApi; controls: MockControls } {
  const { seed = defaultSeed(), signedInAs, provider, ...runtimeOptions } = options
  const rt = new MockRuntime(createDb(seed), { ...DEFAULTS, ...runtimeOptions })
  if (provider) rt.db.session.provider = provider
  if (signedInAs) rt.signInAs(signedInAs)
  // By default the fake Google account is the first listed admin, so a Google sign-in just works.
  const google = createFakeGoogle(() => rt.db.users.find((u) => u.role === 'admin')?.email ?? 'admin@curiouslearning.org')

  // Git Issue #46: the activity library reads the requirement lists the requirements namespace keeps.
  const requirements = createMockRequirements(rt)

  const api: CmsApi = {
    session: mockSession(rt, google),
    languages: mockLanguages(rt),
    stateMachines: mockStateMachines(rt),
    content: mockContent(rt),
    slugs: mockSlugs(rt),
    uploads: mockUploads(rt),
    tokens: mockTokens(rt),
    users: mockUsers(rt),
    graphemes: mockGraphemes(rt),
    phonemes: mockPhonemes(rt),
    words: mockWords(rt),
    syllables: mockSyllables(rt),
    sentences: mockSentences(rt),
    uiTexts: mockUiTexts(rt),
    library: { ...mockLibrary(rt), worklist: mockWorklist(rt, requirements.lists) },
    apps: mockApps(rt),
    schemas: mockSchemas(rt),
    appContents: mockAppContents(rt),
    requirements: requirements.api,
    revisions: mockRevisions(rt),
    languageApps: mockLanguageApps(rt),
    activityLibrary: mockActivityLibrary(rt, requirements.lists),
    home: mockHome(rt, requirements.lists),
    gameManifests: mockGameManifests(rt, requirements.lists),
    groups: mockGroups(rt),
    reviewAssignments: mockReviewAssignments(rt),
    auditLog: mockAuditLog(rt),
    review: mockReview(rt),
  }

  const controls: MockControls = {
    failNext: (message) => rt.failNext(message),
    failNextNetwork: () => rt.failNextNetwork(),
    setOffline: (offline) => rt.setOffline(offline),
    failNextRevision: (failure) => {
      rt.db.revisions.nextFailure = failure
    },
    warnNextRevision: (warnings) => {
      rt.db.revisions.nextWarnings = [...warnings]
    },
    failNextRevisionsRead: (message, read = 'live') => {
      if (read === 'live') rt.db.revisions.nextReadFailure = message
      else rt.db.revisions.readFailures[read] = message
    },
    setPreview: (preview) => {
      rt.db.revisions.preview = preview
    },
    expireSession: () => rt.expireSession(),
    signInAs: (role) => {
      rt.signInAs(role)
    },
    setProvider: (next) => rt.setProvider(next),
    nextGoogleSignIn: (outcome) => google.queue(outcome),
    get googleSignedIn() {
      return google.signedIn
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
