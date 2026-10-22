/**
 * DTOs shared by every CMS feature and by both API implementations (mock and HTTP).
 * Field names follow the server's JSON; see specs/001-cms-frontend/data-model.md.
 */

export type Role = 'admin' | 'user' | 'contributor'
export type Channel = 'production' | 'development'
export type ItemKind = 'engine' | 'core' | 'lang'
export type Orientation = 'portrait' | 'landscape' | 'auto'
export type ManifestType = 'language' | 'other'
export type UserType = 'child' | 'parent' | 'both'
export type TokenPermission = 'upload' | 'edit'

export const ROLES: readonly Role[] = ['admin', 'user', 'contributor']
export const ORIENTATIONS: readonly Orientation[] = ['portrait', 'landscape', 'auto']
export const USER_TYPES: readonly UserType[] = ['child', 'parent', 'both']

/**
 * A manifest entry's user type: one of the known `UserType`s, or any other text the server stored (the contract's
 * `userType` is free text). Unknown values are kept, shown and sent back unchanged, never erased.
 */
export type EntryUserType = UserType | (string & {})

// ── Session ──────────────────────────────────────────────────────────────────

export interface SessionUser {
  readonly email: string
  readonly name: string | null
  readonly picture: string | null
  readonly role: Role
}

export interface SessionInfo {
  /** Whether Google sign-in is configured on the server. */
  readonly configured: boolean
  /** `null` when signed out. */
  readonly user: SessionUser | null
}

/**
 * The Firebase web settings the server reports for Google sign-in (spec 010). Public by design: they identify the
 * Firebase project, they don't authorize anything.
 */
export interface FirebaseWebConfig {
  readonly apiKey: string
  readonly authDomain: string
  readonly projectId: string
  /** The tenant of a common (multi-tenant) project; `null` for a dedicated project. */
  readonly tenantId: string | null
}

/** How the sign-in screen starts a session. */
export type SignInMethod =
  | { readonly kind: 'mock'; readonly signInAs: (role: Role) => Promise<SessionInfo> }
  /** Google sign-in (spec 010): resolves to the new session or rejects with `SignInError`. */
  | { readonly kind: 'google'; readonly signIn: () => Promise<SessionInfo> }

// ── Languages ────────────────────────────────────────────────────────────────

export interface LanguageInput {
  readonly displayName: string
  readonly displayNameNative: string
  readonly description: string
}

export interface Language extends LanguageInput {
  readonly code: string
}

export interface LanguageWithCounts extends Language {
  readonly gamesInProduction: number
  readonly gamesInDevelopment: number
}

// ── Content ──────────────────────────────────────────────────────────────────

export interface Engine {
  readonly slug: string
  readonly title: string
  readonly urlTemplate: string
  readonly hasCoreLevel: boolean
  readonly orientation: Orientation
}

export interface InventoryItem {
  readonly id: string
  readonly kind: ItemKind
  readonly engineSlug: string
  readonly engineTitle: string
  readonly engineHasCoreLevel: boolean
  readonly bookSlug: string | null
  readonly bookTitle: string | null
  readonly langCode: string | null
  readonly languageDisplayName: string | null
  readonly version: number
  readonly status: Channel
  readonly size: number
  readonly hasIcon: boolean
  readonly versionNotes: string
  readonly createdAt: string
}

/** A reference to a content item, as listed in a demotion cascade. */
export interface ContentRef {
  readonly id: string
  readonly kind: ItemKind
  readonly engineSlug: string
  readonly bookSlug: string | null
  readonly langCode: string | null
  readonly version: number
}

export interface PreviewInfo {
  readonly title: string
  readonly channel: Channel
  readonly orientation: Orientation
  /** URL the preview iframe loads. */
  readonly entryUrl: string
}

// ── Slugs and uploads ────────────────────────────────────────────────────────

export interface ReservedEngine {
  readonly slug: string
  /** `true` after the engine's first upload. */
  readonly initialized: boolean
  readonly engine: Engine | null
}

export interface ReservedCore {
  readonly engineSlug: string
  readonly slug: string
}

export interface EngineMeta {
  readonly title: string
  readonly urlTemplate: string
  readonly hasCoreLevel: boolean
  readonly orientation: Orientation
}

export interface EngineUpload {
  readonly engineSlug: string
  readonly file: File
  readonly versionNotes: string
  /** `null` when a contributor uploads a new version of an initialized engine. */
  readonly meta: EngineMeta | null
}

export interface CoreUpload {
  readonly engineSlug: string
  readonly bookSlug: string
  readonly bookTitle: string
  readonly versionNotes: string
  readonly file: File
}

export interface LanguagePackUpload {
  readonly engineSlug: string
  readonly langCode: string
  readonly bookSlug: string | null
  readonly versionNotes: string
  readonly file: File
  readonly icon: File | null
}

// ── Manifests ────────────────────────────────────────────────────────────────

export interface ManifestEntry {
  readonly engineSlug: string
  readonly bookSlug: string | null
  readonly langCode: string
  readonly channel: Channel
  readonly pinnedVersion: number | null
  readonly title: string | null
  readonly userType: EntryUserType | null
  readonly cacheable: boolean
}

export interface ManifestDraft {
  readonly type: ManifestType
  readonly name: string
  readonly langCode: string | null
  readonly displayName: string
  readonly displayNameNative: string
  readonly description: string
  readonly enabled: boolean
  readonly entries: readonly ManifestEntry[]
}

export interface Manifest extends ManifestDraft {
  readonly id: string
  readonly updatedAt: string
  readonly updatedBy: string | null
}

export interface ManifestSummary {
  readonly id: string
  readonly type: ManifestType
  readonly name: string
  readonly langCode: string | null
  readonly enabled: boolean
  readonly devOnly: boolean
  readonly entryCount: number
  readonly devEntryCount: number
  readonly brokenEntryCount: number
  readonly updatedAt: string
  readonly updatedBy: string | null
}

export interface ResolvedPack {
  readonly name: string
  readonly itemId: string
  readonly version: number
  readonly size: number
  readonly status: Channel
}

/** Resolution of one manifest entry; index-aligned with `entries`. */
export interface ResolvedEntry {
  readonly valid: boolean
  readonly development: boolean
  readonly problems: readonly string[]
  readonly title: string
  readonly packs: readonly ResolvedPack[]
}

export interface ManifestDetail {
  readonly manifest: Manifest
  readonly resolved: readonly ResolvedEntry[]
}

// ── Publishing ───────────────────────────────────────────────────────────────

export interface BucketInfo {
  readonly backend: string
  readonly artifacts: number
}

export interface RebuildSummary {
  readonly ok: boolean
  readonly written: number
  readonly skipped: number
  readonly deleted: number
  readonly total: number
  readonly ms: number
  readonly errors: readonly string[]
}

export interface PublishSummary {
  readonly ok: boolean
  readonly copied: number
  readonly upToDate: number
  readonly deleted: number
  readonly total: number
  readonly ms: number
  readonly error: string | null
  readonly cdnInvalidated: number | null
  readonly cdnError: string | null
}

export type RebuildStateName = 'idle' | 'current' | 'queued' | 'running' | 'failed'
export type PublishStateName = 'idle' | 'pending' | 'running' | 'succeeded' | 'failed'

export interface RebuildState {
  readonly state: RebuildStateName
  readonly running: boolean
  readonly scheduled: boolean
  readonly mode: 'full' | 'targeted' | null
  readonly phase: string | null
  readonly currentItem: string | null
  readonly pendingReasons: readonly string[]
  /** Latest requested revision. */
  readonly requestId: number
  /** Revision the CMS bucket represents. */
  readonly completionId: number
  readonly startedAt: string | null
  readonly finishedAt: string | null
  readonly error: string | null
  readonly lastResult: RebuildSummary | null
}

export interface PublishState {
  readonly state: PublishStateName
  readonly running: boolean
  readonly intendedRevision: number
  readonly representedRevision: number
  readonly runningRevision: number | null
  readonly startedAt: string | null
  readonly finishedAt: string | null
  readonly failedAt: string | null
  readonly error: string | null
  readonly lastResult: PublishSummary | null
}

export interface DeliveryStatus {
  readonly cms: BucketInfo
  readonly public: BucketInfo
  readonly baseUrl: string
  readonly publicBaseUrl: string
  readonly cdnEnabled: boolean
  readonly lastPublishAt: string | null
  readonly daysSincePublish: number | null
  readonly rebuild: RebuildState
  readonly publish: PublishState
}

export interface ChangeSet {
  readonly uploaded: readonly { label: string; by: string | null; at: string; status: Channel }[]
  readonly promoted: readonly { label: string; by: string | null; at: string; currentStatus: Channel }[]
  readonly demoted: readonly { label: string; by: string | null; at: string }[]
  readonly manifests: readonly {
    name: string
    type: ManifestType
    langCode: string | null
    updatedAt: string
    updatedBy: string | null
  }[]
  readonly languages: readonly { code: string; displayName: string; createdAt: string }[]
}

export interface StaticChanges {
  /** Time of the last publish; `null` when nothing was ever published. */
  readonly since: string | null
  readonly changes: ChangeSet | null
}

// ── Tokens and users ─────────────────────────────────────────────────────────

export interface McpToken {
  readonly id: string
  readonly ownerEmail: string
  readonly name: string
  readonly permission: TokenPermission
  readonly last4: string
  readonly createdAt: string
}

export interface CreatedToken {
  /** The full token value. It is only ever available here. */
  readonly token: string
  readonly record: McpToken
}

export interface AllowedUser {
  readonly email: string
  readonly role: Role
  readonly autoAddManifest: string | null
  readonly note: string | null
  readonly addedBy: string | null
}

export interface NewAllowedUser {
  readonly email: string
  readonly note: string
  readonly role: Role
}

export interface AllowedUserPatch {
  readonly role?: Role
  readonly autoAddManifest?: string | null
}

// ── Graphemes, phonemes and words (spec 007, contract v1) ───────────────────

/** A phoneme as a sound carries it. */
export interface PhonemeRef {
  readonly id: string
  /** e.g. "c" or "/k/". */
  readonly label: string
  readonly ipa: string | null
}

/** A sound of a language. */
export interface Phoneme extends PhonemeRef {
  readonly languageCode: string
}

/** One grapheme making one phoneme (a grapheme–phoneme correspondence); holds the audio. */
export interface Sound {
  readonly id: string
  readonly graphemeId: string
  readonly phoneme: PhonemeRef
  readonly hasAudio: boolean
  readonly sortOrder: number
  /** Absolute public link to the recording, fetchable without signing in; `null` without one (contract v3 §5). */
  readonly publicAudioUrl: string | null
}

/** A written unit of a language ("c", "sh", "ane"). */
export interface Grapheme {
  readonly id: string
  readonly languageCode: string
  readonly text: string
  readonly notes: string
  readonly hasImage: boolean
  /** Ordered by `sortOrder`. */
  readonly sounds: readonly Sound[]
  readonly createdAt: string
  readonly updatedAt: string
}

/** A sound as a word segment carries it, with its grapheme's text. */
export interface SegmentSound extends Sound {
  readonly graphemeText: string
}

export interface WordSegment {
  readonly position: number
  readonly sound: SegmentSound
}

export interface Word {
  readonly id: string
  readonly languageCode: string
  readonly text: string
  readonly hasAudio: boolean
  /** Absolute public link to the recording, fetchable without signing in; `null` without one (contract v3 §5). */
  readonly publicAudioUrl: string | null
  readonly segments: readonly WordSegment[]
  readonly createdAt: string
  readonly updatedAt: string
}

export interface GraphemeInput {
  readonly languageCode: string
  readonly text: string
  readonly notes?: string
}

export interface GraphemePatch {
  readonly text?: string
  readonly notes?: string
}

export interface SoundPatch {
  readonly phonemeId?: string
  readonly sortOrder?: number
}

export interface PhonemeInput {
  readonly languageCode: string
  readonly label: string
  readonly ipa?: string
}

export interface PhonemePatch {
  readonly label?: string
  readonly ipa?: string | null
}

export interface WordInput {
  readonly languageCode: string
  readonly text: string
  /** Sound ids, in order. */
  readonly segments: readonly string[]
}

export interface WordPatch {
  readonly text?: string
  /** Replaces the whole list. */
  readonly segments?: readonly string[]
}

// ── Apps and their contents (spec 008, docs/app-management/contract.md) ──────

/** A JSON object as parsed from JSON (a schema's root). */
export type JsonObject = Readonly<Record<string, unknown>>

/** One reason the server rejected a document (422). `path` is a JSON pointer; `''` or `/` is the whole document. */
export interface ValidationIssue {
  readonly path: string
  readonly message: string
  /** Why, as a code, when the server says (spec 013: `REFERENCE_NOT_FOUND`, `REFERENCE_WRONG_LANGUAGE`). */
  readonly code?: string
}

/** An app as the list shows it. */
export interface AppSummary {
  readonly id: string
  readonly name: string
  readonly url: string
  readonly schemaVersion: string
  readonly contentCount: number
  readonly createdAt: string
  readonly updatedAt: string
}

/** A game the CMS manages, with its saved content schema (JSON Schema). */
export interface App {
  readonly id: string
  readonly name: string
  readonly url: string
  readonly schema: JsonObject
  /** The schema's `x-schema-version`. */
  readonly schemaVersion: string
  /** Where the app serves its schema (contract v2 §4): `content-schema.json` next to `url`. */
  readonly schemaUrl: string
  /** When the schema was last loaded from `schemaUrl` (ISO); `null` when it was uploaded as a file. */
  readonly schemaFetchedAt: string | null
  readonly createdAt: string
  readonly updatedAt: string
}

export interface AppInput {
  readonly name: string
  readonly url: string
  /** An uploaded schema (the fallback); without it the API loads the schema from the app's `schemaUrl` (contract v2). */
  readonly schema?: JsonObject
}

export interface AppPatch {
  readonly name?: string
  readonly url?: string
  readonly schema?: JsonObject
}

/** A content as the list shows it (without its document). */
export interface ContentSummary {
  readonly id: string
  readonly appId: string
  readonly name: string
  readonly langCode: string
  /** The app's schema version when this content was last validated. */
  readonly schemaVersion: string
  /** The absolute address the launched app fetches the document from (the API's; amended contract). */
  readonly publicUrl: string
  readonly createdAt: string
  readonly updatedAt: string
}

/** A JSON document for one app in one language. */
export interface AppContent extends ContentSummary {
  /** The document (any JSON value). */
  readonly data: unknown
}

export interface ContentInput {
  readonly name: string
  readonly langCode: string
  readonly data: unknown
}

export interface ContentPatch {
  readonly name?: string
  readonly langCode?: string
  readonly data?: unknown
}
