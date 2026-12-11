/**
 * Decoders for the contract's DTOs (cl-cms-express-api docs/openapi.yaml v0.3.0), mapped onto the `CmsApi` types. Fields
 * the SPA doesn't use are dropped. Closed enums the SPA normalizes (role, orientation, channel) fall back like spec 001
 * required; the free-text `userType` is kept as it is, known or not (contracts/http-mapping.md, mismatch 5).
 */
import {
  LANGUAGE_DIRECTIONS,
  LANGUAGE_SCRIPTS,
  LANGUAGE_STATUSES,
  ORIENTATIONS,
  ROLES,
  type AllowedUser,
  type App,
  type AppContent,
  type AppSummary,
  type ContentSummary,
  type JsonObject,
  type Channel,
  type ContentRef,
  type CreatedToken,
  type FirebaseWebConfig,
  type DeliveryStatus,
  type Engine,
  type Grapheme,
  type InventoryItem,
  type ItemKind,
  type Language,
  type LanguageCounts,
  type LanguageWithCounts,
  type ManifestDetail,
  type ManifestSummary,
  type ManifestType,
  type McpToken,
  type Phoneme,
  type PhonemeRef,
  type Problem,
  type PublishStateName,
  type RebuildStateName,
  type ReservedCore,
  type ReservedEngine,
  type SeedResult,
  type StateMachineConfig,
  type TransitionConfig,
  type ResolvedEntry,
  type Sentence,
  type SessionInfo,
  type Sound,
  type StaticChanges,
  type Syllable,
  type TokenPermission,
  type Word,
  type WordSegment,
} from '../types'
import {
  array,
  boolean,
  DecodeError,
  isRecord,
  knownOr,
  nullable,
  number,
  object,
  oneOf,
  string,
  type Decoded,
  type Decoder,
  withDefault,
} from './decode'
import { contentVersionSummary, integer, liveContentVersion, outdatedReference, problem } from './schemaDto'

const ITEM_KINDS: readonly ItemKind[] = ['engine', 'core', 'lang']
const MANIFEST_TYPES: readonly ManifestType[] = ['language', 'other']
const TOKEN_PERMISSIONS: readonly TokenPermission[] = ['upload', 'edit']
const REBUILD_STATES: readonly RebuildStateName[] = ['idle', 'current', 'queued', 'running', 'failed']
const PUBLISH_STATES: readonly PublishStateName[] = ['idle', 'pending', 'running', 'succeeded', 'failed']

/**
 * Spec 001's normalization, for unknown *strings* only: roles become the least privileged, orientations portrait,
 * channels production. A missing field or another type is a malformed answer (FR-006, T034).
 */
const role = knownOr(ROLES, 'contributor')
const orientation = knownOr(ORIENTATIONS, 'portrait')
const channel: Decoder<Channel> = knownOr(['production', 'development'], 'production')
const optionalString = nullable(string)

/** Maps a decoded value; keeps decoders composable. */
function map<A, B>(decoder: Decoder<A>, f: (a: A) => B): Decoder<B> {
  return (value, path) => f(decoder(value, path))
}

// ── Session ──────────────────────────────────────────────────────────────────

/** Which sign-in the server uses (spec 010): the role picker, or Google through Firebase. */
export type Provider = 'mock' | 'firebase'

const sessionUser = object({ email: string, name: optionalString, picture: optionalString, role })

const session = object({
  authenticated: boolean,
  provider: oneOf<Provider>(['mock', 'firebase']),
  user: nullable(sessionUser),
})

/** A string with something in it: an empty setting is a misconfigured server, not a value (spec 010, T014). */
const nonEmptyString: Decoder<string> = (value, path) => {
  const text = string(value, path)
  if (text.trim() === '') throw new DecodeError(path, 'a non-empty string')
  return text
}

/**
 * The Firebase web settings (spec 010, contract A2): all four keys, non-empty, `tenantId` non-empty or `null`. A
 * misconfigured API therefore gets the "server unavailable" screen (FR-011).
 */
export const firebaseWebConfig: Decoder<FirebaseWebConfig> = object({
  apiKey: nonEmptyString,
  authDomain: nonEmptyString,
  projectId: nonEmptyString,
  tenantId: nullable(nonEmptyString),
})

export interface SessionAnswer {
  readonly provider: Provider
  /** The Firebase settings when the provider is `firebase`; `null` otherwise. */
  readonly firebase: FirebaseWebConfig | null
  readonly info: SessionInfo
}

/**
 * `Session` → the provider, its Firebase settings and `SessionInfo` (`configured` = the server uses Google sign-in). A
 * `firebase` provider without valid settings is a malformed answer (FR-011); with `mock`, a `firebase` key is ignored.
 */
export const sessionAnswer: Decoder<SessionAnswer> = (value, path) => {
  const s = session(value, path)
  const firebase = s.provider === 'firebase' && isRecord(value) ? firebaseWebConfig(value['firebase'], `${path}.firebase`) : null
  return {
    provider: s.provider,
    firebase,
    info: { configured: s.provider === 'firebase', user: s.authenticated ? s.user : null },
  }
}

// ── Languages and content ────────────────────────────────────────────────────

const languageCounts: Decoder<LanguageCounts> = object({
  graphemes: withDefault(number, 0),
  phonemes: withDefault(number, 0),
  words: withDefault(number, 0),
  sentences: withDefault(number, 0),
})

export const languageWithCounts: Decoder<LanguageWithCounts> = object({
  code: string,
  displayName: string,
  displayNameNative: string,
  description: string,
  status: oneOf(LANGUAGE_STATUSES),
  allowedTransitions: array(oneOf(LANGUAGE_STATUSES)),
  script: oneOf(LANGUAGE_SCRIPTS),
  direction: oneOf(LANGUAGE_DIRECTIONS),
  counts: languageCounts,
  gamesInProduction: withDefault(number, 0),
  gamesInDevelopment: withDefault(number, 0),
})

export const language: Decoder<Language> = map(languageWithCounts, ({ gamesInProduction: _p, gamesInDevelopment: _d, ...l }) => l)

export const stateMachine: Decoder<StateMachineConfig> = object({
  initial: string,
  states: array(object({ value: string, label: string, pickable: boolean })),
  transitions: array(
    map(
      object({ from: string, to: string, label: string, confirm: withDefault(nullable(string), null) }),
      ({ confirm, ...t }): TransitionConfig => (confirm === null ? t : { ...t, confirm }),
    ),
  ),
})

export const seedResult: Decoder<SeedResult> = object({ words: number, sentences: number })

export const engine: Decoder<Engine> = object({
  slug: string,
  title: string,
  urlTemplate: string,
  hasCoreLevel: boolean,
  orientation,
  // Spec 023 (D3): an API from before CLT-206 leaves it out; `true` is the API's default.
  cacheable: withDefault(boolean, true),
})

export const inventoryItem: Decoder<InventoryItem> = object({
  id: string,
  kind: oneOf(ITEM_KINDS),
  engineSlug: string,
  engineTitle: string,
  engineHasCoreLevel: boolean,
  bookSlug: optionalString,
  bookTitle: optionalString,
  langCode: optionalString,
  languageDisplayName: optionalString,
  version: number,
  status: channel,
  size: number,
  hasIcon: boolean,
  versionNotes: string,
  createdAt: string,
})

export const contentRef: Decoder<ContentRef> = object({
  id: string,
  kind: oneOf(ITEM_KINDS),
  engineSlug: string,
  bookSlug: optionalString,
  langCode: optionalString,
  version: number,
})

/** `Preview` → what `PreviewInfo` needs; `entryUrl` is still relative to the API base URL. */
export const preview = object({ title: string, channel, orientation, entryUrl: string })

/** `DemotionResult` → its cascade. */
export const demotionCascade: Decoder<ContentRef[]> = map(object({ cascaded: array(contentRef) }), (r) => r.cascaded)

export const reservedEngine: Decoder<ReservedEngine> = object({
  slug: string,
  initialized: boolean,
  engine: nullable(engine),
})

export const reservedCore: Decoder<ReservedCore> = object({ engineSlug: string, slug: string })

// ── Manifests ────────────────────────────────────────────────────────────────

const manifestEntry = object({
  engineSlug: string,
  bookSlug: optionalString,
  langCode: string,
  channel,
  pinnedVersion: nullable(number),
  title: optionalString,
  userType: nullable(string),
  cacheable: boolean,
})

export const resolvedEntry: Decoder<ResolvedEntry> = object({
  valid: boolean,
  development: boolean,
  problems: array(string),
  title: string,
  packs: array(object({ name: string, itemId: string, version: number, size: number, status: channel })),
})

const summaryFields = {
  id: string,
  type: oneOf(MANIFEST_TYPES),
  name: string,
  langCode: optionalString,
  enabled: boolean,
  devOnly: boolean,
  entryCount: number,
  devEntryCount: number,
  brokenEntryCount: number,
  updatedAt: string,
  updatedBy: optionalString,
}

/** A summary plus the `publicUrl` the client remembers for `manifests.publicUrl` (research §R6). */
export interface WithPublicUrl<T> {
  readonly value: T
  readonly publicUrl: string
}

export const manifestSummary: Decoder<WithPublicUrl<ManifestSummary>> = map(
  object({ ...summaryFields, publicUrl: string }),
  ({ publicUrl, ...value }) => ({ value, publicUrl }),
)

const manifestDocument = object({
  ...summaryFields,
  displayName: string,
  displayNameNative: string,
  description: string,
  entries: array(manifestEntry),
  resolved: array(resolvedEntry),
  publicUrl: string,
})

/** `Manifest` → `ManifestDetail` (the manifest without counts, and its resolutions). */
export const manifestDetail: Decoder<WithPublicUrl<ManifestDetail>> = map(
  manifestDocument,
  (m: Decoded<typeof manifestDocument>) => ({
    publicUrl: m.publicUrl,
    value: {
      manifest: {
        id: m.id,
        type: m.type,
        name: m.name,
        langCode: m.langCode,
        displayName: m.displayName,
        displayNameNative: m.displayNameNative,
        description: m.description,
        enabled: m.enabled,
        entries: m.entries,
        updatedAt: m.updatedAt,
        updatedBy: m.updatedBy,
      },
      resolved: m.resolved,
    },
  }),
)

/** `ManifestValidation` → its resolutions. */
export const validation: Decoder<ResolvedEntry[]> = map(object({ resolved: array(resolvedEntry) }), (v) => v.resolved)

// ── Publishing ───────────────────────────────────────────────────────────────

const bucket = object({ backend: string, artifacts: number })
const optionalNumber = nullable(number)

export const deliveryStatus: Decoder<DeliveryStatus> = object({
  cms: bucket,
  public: bucket,
  baseUrl: string,
  publicBaseUrl: string,
  cdnEnabled: boolean,
  lastPublishAt: optionalString,
  daysSincePublish: optionalNumber,
  rebuild: object({
    state: oneOf(REBUILD_STATES),
    running: boolean,
    scheduled: boolean,
    mode: nullable(oneOf(['full', 'targeted'])),
    phase: optionalString,
    currentItem: optionalString,
    pendingReasons: array(string),
    requestId: number,
    completionId: number,
    startedAt: optionalString,
    finishedAt: optionalString,
    error: optionalString,
    lastResult: nullable(
      object({
        ok: boolean,
        written: number,
        skipped: number,
        deleted: number,
        total: number,
        ms: number,
        errors: array(string),
      }),
    ),
  }),
  publish: object({
    state: oneOf(PUBLISH_STATES),
    running: boolean,
    intendedRevision: number,
    representedRevision: number,
    runningRevision: optionalNumber,
    startedAt: optionalString,
    finishedAt: optionalString,
    failedAt: optionalString,
    error: optionalString,
    lastResult: nullable(
      object({
        ok: boolean,
        copied: number,
        upToDate: number,
        deleted: number,
        total: number,
        ms: number,
        error: optionalString,
        cdnInvalidated: optionalNumber,
        cdnError: optionalString,
      }),
    ),
  }),
})

export const staticChanges: Decoder<StaticChanges> = object({
  since: optionalString,
  changes: nullable(
    object({
      uploaded: array(object({ label: string, by: optionalString, at: string, status: channel })),
      promoted: array(object({ label: string, by: optionalString, at: string, currentStatus: channel })),
      demoted: array(object({ label: string, by: optionalString, at: string })),
      manifests: array(
        object({
          name: string,
          type: oneOf(MANIFEST_TYPES),
          langCode: optionalString,
          updatedAt: string,
          updatedBy: optionalString,
        }),
      ),
      languages: array(object({ code: string, displayName: string, createdAt: string })),
    }),
  ),
})

// ── Tokens and users ─────────────────────────────────────────────────────────

const tokenFields = {
  id: string,
  ownerEmail: string,
  name: string,
  permission: oneOf(TOKEN_PERMISSIONS),
  last4: string,
  createdAt: string,
}

export const mcpToken: Decoder<McpToken> = object(tokenFields)

/** The flat `CreatedMcpToken` (`{ ...record, token }`) → `{ token, record }`. */
export const createdToken: Decoder<CreatedToken> = map(object({ ...tokenFields, token: string }), ({ token, ...record }) => ({
  token,
  record,
}))

export const allowedUser: Decoder<AllowedUser> = object({
  email: string,
  role,
  autoAddManifest: optionalString,
  note: optionalString,
  addedBy: optionalString,
})

// ── Graphemes, phonemes and words (spec 007, contract v1) ───────────────────

const phonemeRef: Decoder<PhonemeRef> = object({ id: string, label: string, ipa: optionalString })

export const phoneme: Decoder<Phoneme> = object({ id: string, languageCode: string, label: string, ipa: optionalString })

/**
 * A recording's public link (contract v3 §5): text or `null`. A **missing** field also reads as `null`, because the API
 * adds it in parallel (cl-cms-express-api spec 011): without it, graphemes and words still load and simply offer no
 * public recording (spec 009, research R4). Any other value is a malformed answer.
 */
const publicAudioUrl: Decoder<string | null> = (value, path) => (value === undefined ? null : optionalString(value, path))

const soundFields = {
  id: string,
  graphemeId: string,
  phoneme: phonemeRef,
  hasAudio: boolean,
  sortOrder: number,
  publicAudioUrl,
}

export const sound: Decoder<Sound> = object(soundFields)

export const grapheme: Decoder<Grapheme> = object({
  id: string,
  languageCode: string,
  text: string,
  notes: string,
  hasImage: boolean,
  sounds: array(sound),
  createdAt: string,
  updatedAt: string,
})

const wordSegment: Decoder<WordSegment> = object({
  position: number,
  sound: object({ ...soundFields, graphemeText: string }),
})

export const word: Decoder<Word> = object({
  id: string,
  languageCode: string,
  text: string,
  hasAudio: boolean,
  publicAudioUrl,
  // Additive fields (contract §6): a server that predates them still loads, with no gloss and no tags.
  gloss: withDefault(optionalString, null),
  tags: withDefault(array(string), []),
  segments: array(wordSegment),
  createdAt: string,
  updatedAt: string,
})

// ── Syllables and sentences (language library, contract §4 and §5) ──────────

export const syllable: Decoder<Syllable> = object({
  id: string,
  key: string,
  languageCode: string,
  text: string,
  hasAudio: boolean,
  createdAt: string,
  updatedAt: string,
})

export const sentence: Decoder<Sentence> = object({
  id: string,
  key: string,
  languageCode: string,
  text: string,
  gloss: optionalString,
  hasAudio: boolean,
  createdAt: string,
  updatedAt: string,
})

// ── Apps and their contents (spec 008, docs/app-management/contract.md) ─────

/** A JSON object kept as it is (an app's schema). */
const jsonObject: Decoder<JsonObject> = (value, path) => {
  if (!isRecord(value)) throw new DecodeError(path, 'a JSON object')
  return value
}

/** Any JSON value, kept as it is (a content's document); only a missing field fails. */
const jsonValue: Decoder<unknown> = (value, path) => {
  if (value === undefined) throw new DecodeError(path, 'a JSON value')
  return value
}

/** An app's schema state (contract v5 §8.2): the active and latest revisions and whether it needs an import. */
const schemaStateFields = {
  schemaRevision: nullable(integer),
  latestSchemaRevision: nullable(integer),
  schemaStatus: knownOr(['current', 'needs-import'], 'current'),
}

/** API spec 040: the app's engine; an API without the field reads as not linked (spec 053, research R5). */
const engineSlugField = withDefault<string | null>(nullable(string), null)

export const appSummary: Decoder<AppSummary> = object({
  id: string,
  name: string,
  url: string,
  schemaVersion: string,
  contentCount: number,
  createdAt: string,
  updatedAt: string,
  ...schemaStateFields,
  engineSlug: engineSlugField,
})

export const app: Decoder<App> = object({
  id: string,
  name: string,
  url: string,
  schema: jsonObject,
  schemaVersion: string,
  createdAt: string,
  updatedAt: string,
  ...schemaStateFields,
  // Sent only when `schemaStatus` is `needs-import` (contract v5.1 §8.2): absent reads as no problems.
  schemaProblems: withDefault<readonly Problem[]>(array(problem), []),
  engineSlug: engineSlugField,
})

const contentFields = {
  id: string,
  appId: string,
  name: string,
  langCode: string,
  schemaVersion: string,
  publicUrl: string,
  createdAt: string,
  updatedAt: string,
}

const contentSummaryFields = {
  ...contentFields,
  // Spec 013, contract v5 §8.3.
  schemaRevision: nullable(integer),
  versions: array(liveContentVersion),
  schemaOutdated: boolean,
  referencesOutdated: boolean,
  previousReleaseEdit: boolean,
  publicStatus: knownOr(['served', 'legacy', 'not-resolved', 'missing-version'], 'served'),
}

export const contentSummary: Decoder<ContentSummary> = object(contentSummaryFields)

export const appContent: Decoder<AppContent> = object({
  ...contentSummaryFields,
  data: jsonValue,
  version: nullable(contentVersionSummary),
  resolvedAt: nullable(string),
  outdatedReferences: array(outdatedReference),
})
