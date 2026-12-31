/**
 * Decoders for the contract's DTOs (cl-cms-express-api docs/openapi.yaml v0.4.0), mapped onto the `CmsApi` types. Fields
 * the SPA doesn't use are dropped. Closed enums the SPA normalizes (role, orientation) fall back like spec 001
 * required.
 */
import {
  LANGUAGE_DIRECTIONS,
  LANGUAGE_SCRIPTS,
  LANGUAGE_STATUSES,
  ORIENTATIONS,
  REFERENCE_KINDS,
  ROLES,
  type AllowedUser,
  type UserStatus,
  type App,
  type AppContent,
  type AppSummary,
  type ContentSummary,
  type JsonObject,
  type CreatedToken,
  type FirebaseWebConfig,
  type Engine,
  type Grapheme,
  type InventoryItem,
  type ItemKind,
  type Language,
  type LanguageCounts,
  type LanguageVersionResult,
  type LanguageWithCounts,
  type McpToken,
  type Phoneme,
  type PhonemeRef,
  type Problem,
  type ReservedCore,
  type ReservedEngine,
  type SeedResult,
  type StateMachineConfig,
  type TransitionConfig,
  type Sentence,
  type SessionInfo,
  type SessionUser,
  type Sound,
  type Syllable,
  type TokenPermission,
  type Word,
  type WordSegment,
  type VersionProvenance,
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
  type Decoder,
  withDefault,
} from './decode'
import { reviewState } from './libraryDto'
import { contentVersionSource, contentVersionSummary, draftContentVersion, integer, liveContentVersion, outdatedReference, problem } from './schemaDto'

const ITEM_KINDS: readonly ItemKind[] = ['engine', 'core', 'lang']
const TOKEN_PERMISSIONS: readonly TokenPermission[] = ['upload', 'edit']

/**
 * Spec 001's normalization, for unknown *strings* only: roles become the least privileged, orientations portrait. A missing field or another type is a malformed answer (FR-006, T034).
 */
const role = knownOr(ROLES, 'contributor')
const orientation = knownOr(ORIENTATIONS, 'portrait')
const optionalString = nullable(string)

/** Maps a decoded value; keeps decoders composable. */
function map<A, B>(decoder: Decoder<A>, f: (a: A) => B): Decoder<B> {
  return (value, path) => f(decoder(value, path))
}

// ── Session ──────────────────────────────────────────────────────────────────

/** Which sign-in the server uses (spec 010): the role picker, or Google through Firebase. */
export type Provider = 'mock' | 'firebase'

/** The permissions read (Git Issues 61 and 62); a server from before one of them sends none, which means no. */
const permissions = object({ canAddReviewers: withDefault(boolean, false), canUseReviewAssignments: withDefault(boolean, false) })
const sessionUser: Decoder<SessionUser> = map(
  object({ email: string, name: optionalString, picture: optionalString, role, permissions: withDefault(permissions, { canAddReviewers: false, canUseReviewAssignments: false }) }),
  ({ permissions: { canAddReviewers, canUseReviewAssignments }, ...user }) => ({
    ...user,
    ...(canAddReviewers ? { canAddReviewers } : {}),
    ...(canUseReviewAssignments ? { canUseReviewAssignments } : {}),
  }),
)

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

const languageAnswer = object({
  code: string,
  displayName: string,
  displayNameNative: string,
  description: string,
  status: oneOf(LANGUAGE_STATUSES),
  allowedTransitions: array(oneOf(LANGUAGE_STATUSES)),
  script: oneOf(LANGUAGE_SCRIPTS),
  direction: oneOf(LANGUAGE_DIRECTIONS),
  counts: languageCounts,
  games: withDefault(nullable(number), null),
  gamesInProduction: withDefault(number, 0),
  gamesInDevelopment: withDefault(number, 0),
})

/**
 * An API from before part 1 of Git Issue #45 sends no `games`: the number is then the sum of its two old counts, so that a
 * language with games never reads 0 and offers Delete. Part 2 of #45, which removes the two counts, removes this fallback.
 */
export const languageWithCounts: Decoder<LanguageWithCounts> = map(
  languageAnswer,
  ({ games, gamesInProduction, gamesInDevelopment, ...l }) => ({ ...l, games: games ?? gamesInProduction + gamesInDevelopment }),
)

export const language: Decoder<Language> = map(languageWithCounts, ({ games: _games, ...l }) => l)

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
  size: number,
  hasIcon: boolean,
  versionNotes: string,
  createdAt: string,
  // Git Issue 148: absent when no manifest pins the version.
  pinnedBy: withDefault(array(object({ id: string, name: string, langCode: string })), []),
})

// ── Git Issue 58: a version's provenance ──

const recordedReview = { state: reviewState, changedSince: boolean }

const assetProvenance = object({
  key: string,
  audioFingerprint: nullable(string),
  review: object(recordedReview),
  recordings: array(object({ soundId: nullable(string), version: nullable(number), ...recordedReview })),
})

export const versionProvenance: Decoder<VersionProvenance> = object({
  origin: object({
    uploadedAt: string,
    uploadedBy: nullable(object({ userId: nullable(string), role: nullable(string) })),
    sha256: nullable(string),
  }),
  published: nullable(
    object({
      revision: number,
      publishedAt: string,
      rollbackOf: nullable(number),
      live: boolean,
      languages: array(
        object({
          langCode: string,
          apps: array(string),
          record: nullable(
            object({
              snapshotId: nullable(string),
              assetsTotal: number,
              reviewStates: object({ notReviewed: number, aiChecked: number, nativeReviewed: number, problemFound: number }),
              assets: nullable(array(assetProvenance)),
            }),
          ),
        }),
      ),
    }),
  ),
})

/** `Preview` → what `PreviewInfo` needs; `entryUrl` is still relative to the API base URL. */
export const preview = object({ title: string, orientation, entryUrl: string })

const draftContent = object({ id: string, name: string })
/** `DraftPreview` → what `DraftPreviewInfo` needs (Git Issue 57). */
export const draftPreview = object({ title: string, orientation, entryUrl: string, content: draftContent, contents: array(draftContent) })

export const reservedEngine: Decoder<ReservedEngine> = object({
  slug: string,
  initialized: boolean,
  engine: nullable(engine),
})

export const reservedCore: Decoder<ReservedCore> = object({ engineSlug: string, slug: string })

// ── Tokens and users ─────────────────────────────────────────────────────────

const tokenFields = {
  id: string,
  ownerEmail: string,
  name: string,
  permission: oneOf(TOKEN_PERMISSIONS),
  last4: string,
  createdAt: string,
  expiresAt: string,
}

export const mcpToken: Decoder<McpToken> = object(tokenFields)

/** The flat `CreatedMcpToken` (`{ ...record, token }`) → `{ token, record }`. */
export const createdToken: Decoder<CreatedToken> = map(object({ ...tokenFields, token: string }), ({ token, ...record }) => ({
  token,
  record,
}))

export const allowedUser: Decoder<AllowedUser> = object({
  id: string,
  email: string,
  role,
  note: optionalString,
  addedBy: optionalString,
  createdAt: string,
  // An API from before Git Issue 117 sends neither, and lists active users only.
  status: withDefault(oneOf<UserStatus>(['active', 'deactivated']), 'active'),
  deactivatedAt: withDefault(optionalString, null),
  // An API from before Git Issue 61 has no reviewers.
  reviewLanguages: withDefault(array(string), []),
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
  // Git Issue 120; an API without drafts leaves it out.
  drafts: withDefault(array(draftContentVersion), []),
  proposed: withDefault(boolean, false),
}

export const contentSummary: Decoder<ContentSummary> = object(contentSummaryFields)

export const appContent: Decoder<AppContent> = object({
  ...contentSummaryFields,
  data: jsonValue,
  version: nullable(contentVersionSummary),
  resolvedAt: nullable(string),
  outdatedReferences: array(outdatedReference),
})

/** Git Issue 55: a language version's result, its missing references and the stored draft. */
export const languageVersionResult: Decoder<LanguageVersionResult> = object({
  sourceContentId: string,
  sourceVersionId: string,
  langCode: string,
  name: string,
  schemaRevision: integer,
  schemaVersion: string,
  references: integer,
  filled: integer,
  matched: array(
    object({ path: string, type: oneOf(REFERENCE_KINDS), sourceId: string, targetId: string, label: nullable(string), targetLabel: nullable(string), chosen: boolean }),
  ),
  missing: array(object({ path: string, type: oneOf(REFERENCE_KINDS), sourceId: string, label: nullable(string) })),
  missingByType: object({ grapheme: integer, word: integer, sound: integer, syllable: integer, sentence: integer }),
  needsChoice: array(
    object({ path: string, type: oneOf(REFERENCE_KINDS), sourceId: string, label: string, candidates: array(object({ id: string, label: string })) }),
  ),
  ready: boolean,
  dryRun: boolean,
  pendingDraft: nullable(object({ id: string, createdBy: string, createdAt: string, source: contentVersionSource })),
  supersededDraftId: nullable(string),
  content: nullable(appContent),
})
