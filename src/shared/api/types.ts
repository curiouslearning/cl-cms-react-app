/**
 * DTOs shared by every CMS feature and by both API implementations (mock and HTTP).
 * Field names follow the server's JSON; see specs/001-cms-frontend/data-model.md.
 */

export type StaffRole = 'admin' | 'user' | 'contributor'
/** Git Issue 61 (R-59): people from outside, who see the review page and nothing else. */
export type ReviewerRole = 'asset-reviewer' | 'game-reviewer'
export type Role = StaffRole | ReviewerRole
export type ItemKind = 'engine' | 'core' | 'lang'
export type Orientation = 'portrait' | 'landscape' | 'auto'
export type TokenPermission = 'upload' | 'edit'

export const REVIEWER_ROLES: readonly ReviewerRole[] = ['asset-reviewer', 'game-reviewer']
export const ROLES: readonly Role[] = ['admin', 'user', 'contributor', ...REVIEWER_ROLES]

export function isReviewer(role: Role): role is ReviewerRole {
  return REVIEWER_ROLES.some((r) => r === role)
}

export const ORIENTATIONS: readonly Orientation[] = ['portrait', 'landscape', 'auto']

// ── Session ──────────────────────────────────────────────────────────────────

export interface SessionUser {
  readonly email: string
  readonly name: string | null
  readonly picture: string | null
  readonly role: Role
  /** Git Issue 61: the server lets this admin add outside reviewers (its `REVIEWERS_ENABLED`). Absent: it does not. */
  readonly canAddReviewers?: true
  /** Git Issue 62: review assignments exist on this server and this person may use them. Absent: they don't. */
  readonly canUseReviewAssignments?: true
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

export type LanguageStatus = 'draft' | 'active' | 'retired'
export const LANGUAGE_STATUSES: readonly LanguageStatus[] = ['draft', 'active', 'retired']

export type LanguageScript = 'Latin' | 'Bengali' | 'Arabic'
export const LANGUAGE_SCRIPTS: readonly LanguageScript[] = ['Latin', 'Bengali', 'Arabic']

export type LanguageDirection = 'ltr' | 'rtl'
export const LANGUAGE_DIRECTIONS: readonly LanguageDirection[] = ['ltr', 'rtl']

/** Live language-library items of a language (contract: `counts`). */
export interface LanguageCounts {
  readonly graphemes: number
  readonly phonemes: number
  readonly words: number
  readonly sentences: number
}

export interface LanguageInput {
  readonly displayName: string
  readonly displayNameNative: string
  readonly description: string
  /** Sent only when given; the API defaults to `Latin` / `ltr`. */
  readonly script?: LanguageScript
  readonly direction?: LanguageDirection
}

export interface Language {
  readonly code: string
  readonly displayName: string
  readonly displayNameNative: string
  readonly description: string
  readonly status: LanguageStatus
  /** The statuses this one may move to, from the API's state machine; the front end never encodes the rules. */
  readonly allowedTransitions: readonly LanguageStatus[]
  readonly script: LanguageScript
  readonly direction: LanguageDirection
  readonly counts: LanguageCounts
}

export interface LanguageQuery {
  /** Only languages in these statuses; omitted means all. */
  readonly status?: readonly LanguageStatus[]
}

/** What seeding a language from the English template created. */
export interface SeedResult {
  readonly words: number
  readonly sentences: number
}

/** A model's state machine as the API serves it at `GET /api/<model>/_states` (CLT-122, Addendum A2). */
export interface StateConfig {
  readonly value: string
  readonly label: string
  /** Whether pickers offer records in this state. */
  readonly pickable: boolean
}

export interface TransitionConfig {
  readonly from: string
  readonly to: string
  /** The action's name, e.g. "Retire". */
  readonly label: string
  /** When present, the action asks for confirmation with this text first. */
  readonly confirm?: string
}

export interface StateMachineConfig {
  readonly initial: string
  readonly states: readonly StateConfig[]
  readonly transitions: readonly TransitionConfig[]
}

/** The language state machine's config path. */
export const LANGUAGE_STATES_PATH = '/api/languages/_states'

export interface LanguageWithCounts extends Language {
  /** Its games: each game, or game and book, with a language pack. */
  readonly games: number
}

// ── Content ──────────────────────────────────────────────────────────────────

export interface Engine {
  readonly slug: string
  readonly title: string
  readonly urlTemplate: string
  readonly hasCoreLevel: boolean
  readonly orientation: Orientation
  /** Whether devices may cache the engine's packs: "Can be played offline" (spec 023; the API's default is `true`). */
  readonly cacheable: boolean
}

/**
 * What deleting one version did (spec 023): `deleted`, or `deleted-live` when the live revision still uses it (only
 * after `force`) and the editor must publish again; `message` is the server's.
 */
export type DeleteVersionResult = { readonly kind: 'deleted' } | { readonly kind: 'deleted-live'; readonly message: string }

/** Git Issue 148: a manifest that pins a content version (the API's `ContentItem.pinnedBy`, since its Git Issue 121). */
export interface PinningManifest {
  readonly id: string
  readonly name: string
  readonly langCode: string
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
  readonly size: number
  readonly hasIcon: boolean
  readonly versionNotes: string
  readonly createdAt: string
  /**
   * Git Issue 148: the manifests that pin this version, in the API's order; empty when none does (the API leaves the
   * field out then, and on an upload's answer: a new version is never pinned).
   */
  readonly pinnedBy: readonly PinningManifest[]
}

/** Git Issue 58: a review state as it was at a Publish. */
export type RecordedReview = Pick<CurrentReview, 'state' | 'changedSince'>

/** Git Issue 58: one library item a published version's games used, as it was then. */
export interface AssetProvenance {
  readonly key: string
  /** The audio it had, as in the snapshot; `null` without audio. */
  readonly audioFingerprint: string | null
  readonly review: RecordedReview
  /** The recordings it served: one, or one per sound of a letter. */
  readonly recordings: readonly (RecordedReview & {
    readonly soundId: string | null
    /** `null` when no version was kept of the recording. */
    readonly version: number | null
  })[]
}

/** Git Issue 58: a language a Publish sent the version in, and what the games that use it there were made from. */
export interface PublishedProvenance {
  readonly langCode: string
  readonly apps: readonly string[]
  /** `null`: not recorded. */
  readonly record: {
    /** `null` when these games used no library item. */
    readonly snapshotId: string | null
    readonly assetsTotal: number
    readonly reviewStates: Readonly<Record<ReviewState, number>>
    /** `null` when the answer has several languages: ask for one. */
    readonly assets: readonly AssetProvenance[] | null
  } | null
}

/** Git Issue 58 (R-66): where an uploaded version came from, and what the newest Publish that sent it was made from. */
export interface VersionProvenance {
  readonly origin: {
    readonly uploadedAt: string
    /** Ids and roles only, never a name or an email; `null` where it is not known. */
    readonly uploadedBy: { readonly userId: string | null; readonly role: string | null } | null
    /** SHA-256 of the ZIP; `null`: not recorded. */
    readonly sha256: string | null
  }
  /** `null` when no Publish sent the version. */
  readonly published: {
    readonly revision: number
    readonly publishedAt: string
    readonly rollbackOf: number | null
    readonly live: boolean
    readonly languages: readonly PublishedProvenance[]
  } | null
}

export interface PreviewInfo {
  readonly title: string
  readonly orientation: Orientation
  /** URL the preview iframe loads. */
  readonly entryUrl: string
}

/** A gameplay document a draft preview can play (Git Issue 57). */
export interface DraftContent {
  readonly id: string
  readonly name: string
}

/** A language's game with the library as it is now, before Publish (Git Issue 57). */
export interface DraftPreviewInfo extends PreviewInfo {
  /** The gameplay document that plays. */
  readonly content: DraftContent
  /** Every one the game could play in the language, by name. */
  readonly contents: readonly DraftContent[]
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
  /** The app icon PNG. Required: an app without an icon is not published, so every new version carries one (spec 019). */
  readonly icon: File
}

// ── Tokens and users ─────────────────────────────────────────────────────────

export interface McpToken {
  readonly id: string
  readonly ownerEmail: string
  readonly name: string
  readonly permission: TokenPermission
  readonly last4: string
  readonly createdAt: string
  /** When the token stops working: 90 days after `createdAt`, never renewed (the API's spec 070). */
  readonly expiresAt: string
}

export interface CreatedToken {
  /** The full token value. It is only ever available here. */
  readonly token: string
  readonly record: McpToken
}

/** Whether a user can sign in (`active`) or was deactivated (Git Issue 117). */
export type UserStatus = 'active' | 'deactivated'

export interface AllowedUser {
  /** Stable id (API spec 037-user-ids); a deactivated user who is added again keeps it. */
  readonly id: string
  readonly email: string
  readonly role: Role
  readonly note: string | null
  readonly addedBy: string | null
  /** When this allowlist entry was made (or made again). */
  readonly createdAt: string
  /** A deactivated user keeps the role and note of their last entry (Git Issue 117). */
  readonly status: UserStatus
  /** When the user was deactivated; null while active. */
  readonly deactivatedAt: string | null
  /** The codes of the languages a reviewer covers (Git Issue 61); none for staff. */
  readonly reviewLanguages: readonly string[]
}

export interface NewAllowedUser {
  readonly email: string
  readonly note: string
  readonly role: Role
  /** For a reviewer only: the API refuses it for staff. */
  readonly reviewLanguages?: readonly string[]
}

export interface AllowedUserPatch {
  readonly role?: Role
  readonly reviewLanguages?: readonly string[]
  /** The user's role as the page showed it, in every change (Git Issue 183): refused (409) once it is another (Git Issue 61). */
  readonly expectedRole: Role
  /** The user's review languages as the page showed them: refused (409) once they are others (Git Issue 61). */
  readonly expectedReviewLanguages?: readonly string[]
}

// ── Review (Git Issue 61, R-59) ──────────────────────────────────────────────

/** The kinds of asset a reviewer looks at or listens to. */
export const REVIEW_ASSET_TYPES = ['grapheme', 'word', 'syllable', 'sentence'] as const
export type ReviewAssetType = (typeof REVIEW_ASSET_TYPES)[number]

export interface ReviewLanguage {
  readonly code: string
  readonly displayName: string
}

/** A recording of the whole asset (`label` null) or of one of a letter's sounds; no address when there is none yet. */
export interface ReviewRecording {
  readonly label: string | null
  readonly audioUrl: string | null
}

export interface ReviewAsset {
  readonly type: ReviewAssetType
  readonly id: string
  readonly text: string
  readonly imageUrl: string | null
  readonly recordings: readonly ReviewRecording[]
}

export interface ReviewAssetQuery {
  readonly language: string
  readonly type: ReviewAssetType
  readonly limit: number
  readonly offset: number
}

export interface ReviewAssetPage {
  readonly items: readonly ReviewAsset[]
  readonly total: number
  readonly limit: number
  readonly offset: number
}

/** A game of the language that is live, as it was published: its title and the version of each part. */
export interface ReviewGame {
  readonly appKey: string
  readonly title: string
  readonly packs: readonly { readonly kind: ItemKind; readonly version: number }[]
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
  /** What the word means, for editors (language library); `null` when none. Not in the public projection. */
  readonly gloss: string | null
  /** Free labels, at most 20 of 1 to 40 characters each, no duplicates. */
  readonly tags: readonly string[]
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
  /** At most 500 characters; `""` stores none. */
  readonly gloss?: string
  readonly tags?: readonly string[]
}

export interface WordPatch {
  readonly text?: string
  /** Replaces the whole list. */
  readonly segments?: readonly string[]
  /** `""` clears it. */
  readonly gloss?: string
  /** Replaces the whole list. */
  readonly tags?: readonly string[]
}

// ── Language library: syllables, sentences, the asset registry and snapshots (spec 016; cl-cms-express-api spec 019) ──

/** A syllable: text plus optional audio (it has no composition). */
export interface Syllable {
  readonly id: string
  /** Stable, e.g. `sw.syllable.ki`; never changes when the text is edited. */
  readonly key: string
  readonly languageCode: string
  readonly text: string
  readonly hasAudio: boolean
  readonly createdAt: string
  readonly updatedAt: string
}

export interface SyllableInput {
  readonly languageCode: string
  /** 1 to 100 characters, trimmed. */
  readonly text: string
}

export interface SyllablePatch {
  readonly text?: string
}

export interface Sentence {
  readonly id: string
  readonly key: string
  readonly languageCode: string
  readonly text: string
  readonly gloss: string | null
  readonly hasAudio: boolean
  readonly createdAt: string
  readonly updatedAt: string
}

export interface SentenceInput {
  readonly languageCode: string
  /** 1 to 500 characters, trimmed. */
  readonly text: string
  /** At most 500 characters; `null` or `""` stores none. */
  readonly gloss?: string | null
}

export interface SentencePatch {
  readonly text?: string
  /** `null` or `""` clears it. */
  readonly gloss?: string | null
}

export type AssetType = 'grapheme' | 'phoneme' | 'syllable' | 'word' | 'sentence'
export const ASSET_TYPES: readonly AssetType[] = ['grapheme', 'phoneme', 'syllable', 'word', 'sentence']

/** Git Issue 40: the review states of an item or a recording, in the order the screens offer them. */
export const REVIEW_STATES = ['notReviewed', 'aiChecked', 'nativeReviewed', 'problemFound'] as const
export type ReviewState = (typeof REVIEW_STATES)[number]

/** The review state of an item or of one of its recordings. */
export interface CurrentReview {
  readonly state: ReviewState
  /** When it was set; `null`: never. */
  readonly reviewedAt: string | null
  /** The item's content changed after the state was set. */
  readonly changedSince: boolean
}

/** One entry of a review history: a state, a comment or both. */
export interface AssetReview {
  readonly id: string
  readonly assetId: string
  /** The recording the entry is about; `null` for the item itself. */
  readonly audioVersionId: string | null
  /** `null` for a comment that set no state. */
  readonly state: ReviewState | null
  readonly comment: string | null
  /** `bearer`: made with a token (an AI client). */
  readonly via: 'session' | 'bearer'
  readonly createdAt: string
  /** `null` for contributors, to whom the API hides the email. */
  readonly createdBy: string | null
}

/** A state, a comment (at most 500 characters) or both; `problemFound` needs a comment. */
export interface ReviewInput {
  readonly state?: ReviewState
  readonly comment?: string
  /** The `contentMarker` of the item as it was read: the API answers 409 when its content is another one now. */
  readonly contentMarker?: string
}

/** A row of the library registry (contract §1). */
export interface LibraryAssetSummary {
  /** The asset's own id: use it with `/api/words/{id}`, `/api/syllables/{id}` and so on. */
  readonly id: string
  /** For display and references, e.g. `sw.word.kitabu`. */
  readonly key: string
  readonly type: AssetType
  readonly languageCode: string
  readonly text: string
  /** Words and sentences; `null` otherwise. */
  readonly gloss: string | null
  /** A word's segments' IPA (or labels) joined by spaces, a phoneme's IPA; `null` otherwise. */
  readonly pronunciation: string | null
  /** Words; `[]` otherwise. */
  readonly tags: readonly string[]
  readonly audioState: 'linked' | 'missing'
  /** Absolute, authenticated GET address of the audio; `null` when missing, and for graphemes and phonemes. */
  readonly audioUrl: string | null
  /** Graphemes only. */
  readonly soundsWithAudio: number | null
  /** Graphemes only. */
  readonly soundsTotal: number | null
  readonly usedByApps: readonly { readonly appId: string; readonly appName: string }[]
  /** Git Issue 83: how many pictures or recordings an AI client sent wait for review (a letter counts its sounds'). */
  readonly pendingMediaDrafts: number
  /** Git Issue 40. */
  readonly review: CurrentReview
  readonly createdAt: string
  readonly updatedAt: string
}

export interface SoundView {
  readonly id: string
  readonly graphemeId: string
  readonly graphemeText: string
  readonly phoneme: PhonemeRef
  readonly hasAudio: boolean
  readonly audioUrl: string | null
  readonly sortOrder: number
}

export interface SegmentView {
  readonly position: number
  readonly sound: SoundView
}

/** The type-specific part of an asset's detail. */
export type AssetDetailPart =
  | { readonly type: 'grapheme'; readonly notes: string; readonly hasImage: boolean; readonly sounds: readonly SoundView[] }
  | { readonly type: 'phoneme'; readonly ipa: string | null; readonly sounds: readonly SoundView[] }
  | { readonly type: 'syllable' }
  | { readonly type: 'word'; readonly segments: readonly SegmentView[] }
  | { readonly type: 'sentence' }

export interface AssetUsedByContent {
  readonly contentId: string
  readonly contentName: string
  readonly langCode: string
  /** Some live version is on the app's active schema version. */
  readonly active: boolean
  /** `type` is a plain string: the contract does not close the set of kinds. */
  readonly references: readonly { readonly path: string; readonly type: string; readonly id: string }[]
}

export interface AssetUsedBy {
  readonly appId: string
  readonly appName: string
  readonly contents: readonly AssetUsedByContent[]
}

export const MEDIA_DRAFT_STATUSES = ['pending', 'superseded', 'discarded', 'accepted'] as const
export type MediaDraftStatus = (typeof MEDIA_DRAFT_STATUSES)[number]
export const MEDIA_DRAFT_ASSET_TYPES = ['grapheme', 'word', 'syllable', 'sentence'] as const
export const MEDIA_DRAFT_FIELDS = ['image', 'audio'] as const

/**
 * Git Issue 83: a picture or recording an AI client (a token) sent, which the apps are not served until an editor signed
 * in with a session accepts it. `fileUrl` is the signed-in route of its file, made absolute on the API's own origin.
 */
export interface MediaDraft {
  readonly id: string
  readonly assetId: string
  readonly assetType: (typeof MEDIA_DRAFT_ASSET_TYPES)[number]
  readonly field: (typeof MEDIA_DRAFT_FIELDS)[number]
  /** The letter's sound that holds the recording; `null` otherwise. */
  readonly soundId: string | null
  readonly contentType: string
  readonly bytes: number
  readonly status: MediaDraftStatus
  readonly createdAt: string
  /** The token owner's email. */
  readonly createdBy: string
  readonly reviewedBy: string | null
  readonly reviewedAt: string | null
  /** Git Issue 39: what the sender wrote about a recording; `null` without one. */
  readonly note: string | null
  readonly fileUrl: string
}

/**
 * Git Issue 39: one recording an item's audio (a letter: a sound's) ever had. Nothing overwrites or removes one. `fileUrl`
 * is the signed-in route of its file, made absolute on the API's own origin.
 */
export interface AudioVersion {
  readonly id: string
  readonly assetId: string
  readonly assetType: (typeof MEDIA_DRAFT_ASSET_TYPES)[number]
  /** The letter's sound that has the recording; `null` otherwise. */
  readonly soundId: string | null
  /** From 1, per item or sound. */
  readonly version: number
  /** The apps are served this one. */
  readonly current: boolean
  readonly contentType: string
  readonly bytes: number | null
  readonly note: string | null
  /** `null` for a recording from before versions were kept. */
  readonly uploadedAt: string | null
  /** `null` when unknown, and for contributors, to whom the API hides the email. */
  readonly uploadedBy: string | null
  /** Git Issue 40: this recording's own; a new one starts at `notReviewed`. */
  readonly review: CurrentReview
  readonly fileUrl: string
}

export interface LibraryAssetDetail extends LibraryAssetSummary {
  /** Git Issue 40: names the content as read, to send back with a review; `null` from an API without it. */
  readonly contentMarker: string | null
  readonly detail: AssetDetailPart
  readonly usedBy: readonly AssetUsedBy[]
  /** Git Issue 83: the pending media drafts, newest first (`[]` from an API without them). */
  readonly mediaDrafts: readonly MediaDraft[]
}

export interface LibrarySummary {
  readonly languageCode: string
  readonly counts: Readonly<Record<AssetType, { readonly total: number; readonly missingAudio: number }>>
  /** `null` before the first snapshot. */
  readonly latestSnapshotId: string | null
}

/** Git Issue 41: the types with recordings of their own (a phoneme's is its letters' sounds'), in the worklist's order. */
export const RECORDED_TYPES = ['grapheme', 'syllable', 'word', 'sentence'] as const
export type RecordedType = (typeof RECORDED_TYPES)[number]

/** A game switched on in the language, and what it still needs. */
export interface WorklistGame {
  readonly appId: string
  readonly title: string
  readonly status: LanguageAppCheckStatus
  /** Why the check couldn't run; null otherwise. */
  readonly message: string | null
  /** How many more items its rules ask for that pass their checks, recorded ones included; an upper bound when rules overlap. */
  readonly short: number
  /** Items of the whole worklist this game needs recorded; an upper bound when letters share a sound. */
  readonly toRecord: number
  /** Items its rules ask for beyond what the library has; an upper bound when rules overlap. */
  readonly notInLibrary: number
}

/** A library item that is not fully recorded. */
export interface WorklistItem {
  readonly id: string
  readonly key: string
  readonly type: RecordedType
  readonly text: string
  readonly gloss: string | null
  readonly pronunciation: string | null
  /** The games with a rule that is short of items and fails this one for its recording. */
  readonly neededBy: readonly { readonly appId: string; readonly title: string }[]
  /** A recording sent for it waits for review; null for a letter, whose sounds each say so. */
  readonly pendingDraft: boolean | null
  /** A letter's unrecorded sounds, each one recording to upload (`[]`: no sound yet); null for every other type. */
  readonly sounds: readonly { readonly id: string; readonly phoneme: PhonemeRef; readonly pendingDraft: boolean }[] | null
}

/** What games ask for that the library does not have: so many new items of one kind. Not an item, and stored nowhere. */
export interface WorklistToCreate {
  readonly type: RecordedType
  /** How many at most; one new item can count for several lines. */
  readonly upTo: number
  /** The tag a word needs to count; null when any item of the type does. */
  readonly tag: string | null
  /** The longest text, in characters as a reader sees them; null without a limit. */
  readonly maxTextLength: number | null
  readonly neededBy: WorklistItem['neededBy']
}

/** What still needs a recording in a language: what a game needs first, then by type and text. */
export interface RecordingWorklist extends Page<WorklistItem> {
  readonly languageCode: string
  /** Items per type in the whole worklist, whatever the filter. */
  readonly counts: Readonly<Record<RecordedType, number>>
  readonly games: readonly WorklistGame[]
  /** What matches the filter of what is still to be created, whatever the page; not counted in `counts` or `total`. */
  readonly toCreate: readonly WorklistToCreate[]
}

export interface LibrarySnapshot {
  /** `<languageCode>-<YYYY-MM-DD>.<n>` */
  readonly id: string
  readonly languageCode: string
  readonly day: string
  readonly n: number
  readonly digest: string
  readonly assetCount: number
  readonly counts: Readonly<Record<AssetType, number>>
  readonly createdAt: string
  /** Who took it; `null` for contributors, to whom the API hides the email. */
  readonly createdBy: string | null
}

/** A snapshot holds the parent app's UI text too (Git Issue #43), which the library's tabs don't list. */
export type SnapshotItemType = AssetType | 'ui_text'

export interface SnapshotItem {
  readonly assetId: string
  readonly type: SnapshotItemType
  readonly key: string
  readonly text: string
  readonly contentFingerprint: string
  readonly audioFingerprint: string | null
}

export interface LibrarySnapshotDetail extends LibrarySnapshot {
  readonly items: readonly SnapshotItem[]
}

/** The answer to creating a snapshot: `unchanged` is true when the library equals the latest snapshot (nothing created). */
export interface CreatedSnapshot extends LibrarySnapshotDetail {
  readonly unchanged: boolean
}

/** A UI text of the parent app (Git Issue #43): one app key in one language. English is the source. */
export interface UiText {
  readonly id: string
  /** The library key, from the app key, e.g. `fr.ui_text.common-tryagain`; never changes. */
  readonly key: string
  /** The app's key, e.g. `common.tryAgain`. */
  readonly uiKey: string
  readonly languageCode: string
  /** Exactly as written: spaces at the start or end are part of it. */
  readonly text: string
  /** A translation: the English it was made from; `null` for English. */
  readonly sourceText: string | null
  /** A translation's review state (piece 2); `null` for English, which needs no approval. */
  readonly state: UiTextState | null
  /** When and by whom (an email) the translation was approved; `null` for a draft and for English. */
  readonly approvedAt: string | null
  readonly approvedBy: string | null
  readonly hasAudio: boolean
  readonly createdAt: string
  readonly updatedAt: string
}

/**
 * A translation's review state (Git Issue #43, piece 2): a new or reworded translation is a draft; an editor signed in
 * to the CMS approves it; once the English changes it is out of date until it is updated or approved again as is.
 */
export type UiTextState = 'draft' | 'outOfDate' | 'approved'

/** One language in the UI text audit: its counts, and the keys that need work, in the English order. */
export interface UiTextAuditLanguage {
  readonly languageCode: string
  readonly displayName: string
  readonly counts: { readonly missing: number; readonly draft: number; readonly outOfDate: number; readonly approved: number }
  readonly keys: { readonly missing: readonly string[]; readonly draft: readonly string[]; readonly outOfDate: readonly string[] }
}

/** The UI text audit: every language but English and retired ones, in code order. */
export interface UiTextAudit {
  readonly sourceLanguage: string
  /** English strings. */
  readonly total: number
  readonly languages: readonly UiTextAuditLanguage[]
}

/** A language's file for the app (`<code>.json`), exactly as the API wrote it. */
export interface UiTextExport {
  readonly fileName: string
  readonly text: string
}

export interface UiTextInput {
  readonly languageCode: string
  readonly uiKey: string
  /** Sent exactly as typed. */
  readonly text: string
}

export interface UiTextPatch {
  readonly text?: string
}

/** The app's English file (`en.json`) as read: its keys and texts, checked by the API. */
export type UiTextStrings = Readonly<Record<string, unknown>>

/** What an import of the English file adds, changes and leaves; `applied` is false for the preview. */
export interface UiTextImport {
  readonly languageCode: string
  /** Strings in the file. */
  readonly total: number
  readonly added: readonly { readonly uiKey: string; readonly text: string }[]
  readonly changed: readonly { readonly uiKey: string; readonly from: string; readonly to: string }[]
  readonly unchanged: number
  /** In the CMS but not in the file: kept. */
  readonly notInFile: readonly { readonly uiKey: string; readonly text: string }[]
  readonly applied: boolean
}

export interface Page<T> {
  readonly items: readonly T[]
  /** Every match, ignoring paging. */
  readonly total: number
  readonly limit: number
  readonly offset: number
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

/** Whether an app's schema is in use as a version, or must be imported first (contract v5 §8.2). */
export type SchemaStatus = 'current' | 'needs-import'

/** An app as the list shows it. */
export interface AppSummary {
  readonly id: string
  readonly name: string
  readonly url: string
  /** The active version's `schemaVersion` (legacy apps: the stored schema's). */
  readonly schemaVersion: string
  readonly contentCount: number
  readonly createdAt: string
  readonly updatedAt: string
  /** The active schema revision; `null` when the app has no version (contract v5 §8.2). */
  readonly schemaRevision: number | null
  /** The highest revision, which may not be active; `null` when the app has none. */
  readonly latestSchemaRevision: number | null
  readonly schemaStatus: SchemaStatus
  /** The engine whose gameplay data schema the app holds (API spec 040); `null` when the app is not linked. */
  readonly engineSlug: string | null
}

/** A game the CMS manages, with its saved content schema (JSON Schema). */
export interface App {
  readonly id: string
  readonly name: string
  readonly url: string
  readonly schema: JsonObject
  /** The active version's `schemaVersion` (legacy apps: the stored schema's `x-schema-version`). */
  readonly schemaVersion: string
  readonly createdAt: string
  readonly updatedAt: string
  /** The active schema revision; `null` when the app has no version (contract v5 §8.2). */
  readonly schemaRevision: number | null
  readonly latestSchemaRevision: number | null
  readonly schemaStatus: SchemaStatus
  /** Why the app needs an import; empty unless `schemaStatus` is `needs-import`. */
  readonly schemaProblems: readonly Problem[]
  /** The engine whose gameplay data schema the app holds (API spec 040); `null` when the app is not linked. */
  readonly engineSlug: string | null
}

/**
 * A new app: its revision 1 is `definition`, active (contract v5 §8.2). Without a definition the app is registered
 * without a schema (contract v5.1 change 16): nothing is fetched, `schemaStatus` is `needs-import` with the problem
 * `SCHEMA_MISSING`, and content writes are refused until an admin saves or imports a first version.
 */
export interface AppInput {
  readonly name: string
  readonly url: string
  readonly definition?: Definition
}

/** The `schemaProblems` code of an app created without a schema (contract v5.1 §7.1). */
export const SCHEMA_MISSING = 'SCHEMA_MISSING'

/** The schema is not part of an app's edit (spec 013, US4 scenario 3): versions are saved in the builder. */
export interface AppPatch {
  readonly name?: string
  readonly url?: string
  /** Links the app to an initialized engine (admins, API spec 040); `null` unlinks it. */
  readonly engineSlug?: string | null
}

/** What the public content URL answers for a content (contract v5 §6.6). */
export type PublicStatus = 'served' | 'legacy' | 'not-resolved' | 'missing-version'

/** A content's newest version for one schema version (contract v5 §8.3). */
export interface LiveContentVersion {
  readonly id: string
  readonly schemaRevision: number
  readonly schemaVersion: string
  readonly createdAt: string
  readonly createdBy: string
  /** Its schema version is the active one (it is the served version). */
  readonly active: boolean
  readonly schemaOutdated: boolean
  readonly referencesOutdated: boolean
}

/** A content as the list shows it (without its document). */
export interface ContentSummary {
  readonly id: string
  readonly appId: string
  readonly name: string
  readonly langCode: string
  /** The served version's schema version, else the stored document's (legacy). */
  readonly schemaVersion: string
  /** The absolute address the launched app fetches the document from (the API's; amended contract). */
  readonly publicUrl: string
  readonly createdAt: string
  readonly updatedAt: string
  /** The served version's schema revision; `null` when the content is not served from a version (spec 013, v5). */
  readonly schemaRevision: number | null
  /** One per schema revision the content has a version for, by revision; empty when unversioned. */
  readonly versions: readonly LiveContentVersion[]
  /** No version for the app's active schema version. */
  readonly schemaOutdated: boolean
  /** The served version's references are outdated. */
  readonly referencesOutdated: boolean
  /** The previous release edited the content after this release did (contract §8.3.4). */
  readonly previousReleaseEdit: boolean
  readonly publicStatus: PublicStatus
  /**
   * Git Issue 120: the pending drafts, at most one per revision, by revision: versions an AI client wrote (an MCP tool or
   * a bearer token) that a signed-in editor has not accepted or discarded yet. The app is never served a draft.
   */
  readonly drafts: readonly DraftContentVersion[]
  /**
   * Git Issue 120: a proposed document, which an AI client created and no editor accepted yet: drafts only, no version,
   * not a content of the app (listed only on request, read only as its draft) until its draft is accepted.
   */
  readonly proposed: boolean
}

/** A pending draft of a content (Git Issue 120). */
export interface DraftContentVersion {
  readonly id: string
  readonly schemaRevision: number
  readonly schemaVersion: string
  readonly createdAt: string
  /** The email of the person, or of the token's owner, who wrote it. */
  readonly createdBy: string
  /** How it was written (Git Issue 55, review): `generated` from another language's version, else with a token; `null` from an older API. */
  readonly source: ContentVersionSource | null
}

/** `accepted`: stored from a draft an editor accepted (Git Issue 120). `generated`: a draft filled from another language's document (Git Issue 55). */
export type ContentVersionSource = 'editor' | 're-resolve' | 'adopted' | 'accepted' | 'generated'

/** A draft's status (Git Issue 120): pending until accepted or discarded; superseded by a newer draft. */
export const DRAFT_STATUSES = ['pending', 'accepted', 'discarded', 'superseded'] as const
export type DraftStatus = (typeof DRAFT_STATUSES)[number]

/** One immutable version of a content (contract v5 §8.3). */
export interface ContentVersionSummary {
  readonly id: string
  readonly contentId: string
  readonly schemaRevision: number
  readonly schemaVersion: string
  readonly source: ContentVersionSource
  readonly basedOnVersionId: string | null
  readonly createdAt: string
  readonly createdBy: string
  /** The newest non-draft version for its schema version. */
  readonly live: boolean
  /** Live, and its schema version is the active one. */
  readonly served: boolean
  readonly schemaOutdated: boolean
  readonly hasReferences: boolean
  /** `null` when it has no resolved snapshot. */
  readonly resolvedAt: string | null
  /** `null` for a version a person saved; a draft's status otherwise. A draft is never live (Git Issue 120). */
  readonly draftStatus: DraftStatus | null
  /** Who accepted or discarded the draft, and when. */
  readonly reviewedBy: string | null
  readonly reviewedAt: string | null
}

export interface ContentVersion extends ContentVersionSummary {
  readonly data: JsonObject
  /** Computed for live versions; `false` for superseded ones. */
  readonly referencesOutdated: boolean
  readonly outdatedReferences: readonly OutdatedReference[]
}

/** A copy of a content version validated against another schema version; nothing stored (contract §8.3.2). */
export interface PreparedContentVersion {
  readonly schemaRevision: number
  readonly schemaVersion: string
  /** The source version; `null` when copied from an unversioned content's stored document. */
  readonly basedOnVersionId: string | null
  readonly data: JsonObject
  readonly ok: boolean
  readonly issues: readonly ValidationIssue[]
}

/** A JSON document for one app in one language. */
export interface AppContent extends ContentSummary {
  /** The shown version's document (any JSON value). */
  readonly data: unknown
  /** The shown version; `null` for an unversioned content. */
  readonly version: ContentVersionSummary | null
  readonly resolvedAt: string | null
  readonly outdatedReferences: readonly OutdatedReference[]
}

/** The target item for a source item (Git Issue 170), for every reference to it: it overrides the match by key. */
export interface LanguageVersionChoice {
  readonly type: ReferenceKind
  readonly sourceId: string
  readonly targetId: string
}

/** What a language version asks for (Git Issue 55): the target language, and optionally a name, a revision, a dry run and choices. */
export interface LanguageVersionInput {
  readonly langCode: string
  /** Default: the source's name. The draft goes on the target language's document of that name, else a proposed one. */
  readonly name?: string
  /** The revision whose live version is copied; default the active one. */
  readonly schemaRevision?: number
  /** Store nothing, only answer what would be filled. */
  readonly dryRun?: boolean
  /** At most 1000; one that names no reference of the document is ignored. */
  readonly choices?: readonly LanguageVersionChoice[]
}

/** A reference the target library could not fill (Git Issue 55). */
export interface MissingReference {
  /** JSON pointer of the reference in the document. */
  readonly path: string
  readonly type: ReferenceKind
  readonly sourceId: string
  /** The source item's text (a sound: its letter and phoneme); `null` when the source library no longer has it. */
  readonly label: string | null
}

/** A reference a language version filled (Git Issue 55), with both texts so a reviewer can check the pairing. */
export interface MatchedReference {
  readonly path: string
  readonly type: ReferenceKind
  readonly sourceId: string
  readonly targetId: string
  readonly label: string | null
  /** The target item's text; `null` when the target library does not have it. */
  readonly targetLabel: string | null
  /** Filled by a choice rather than matched by key. */
  readonly chosen: boolean
}

/** A reference only a choice can fill (Git Issue 55): its key has a collision suffix, or several target items share its slug. */
export interface ChoiceNeeded {
  readonly path: string
  readonly type: ReferenceKind
  readonly sourceId: string
  readonly label: string
  readonly candidates: readonly { readonly id: string; readonly label: string }[]
}

/** The target document's draft waiting for review, which creating replaces (Git Issue 55). */
export interface PendingDraft {
  readonly id: string
  readonly createdBy: string
  readonly createdAt: string
  readonly source: ContentVersionSource
}

/** What a language version filled and what it could not (Git Issue 55); `content` is the stored draft, if any. */
export interface LanguageVersionResult {
  readonly sourceContentId: string
  readonly sourceVersionId: string
  readonly langCode: string
  readonly name: string
  readonly schemaRevision: number
  readonly schemaVersion: string
  readonly references: number
  readonly filled: number
  /** The filled references, in document order. */
  readonly matched: readonly MatchedReference[]
  readonly missing: readonly MissingReference[]
  readonly missingByType: Readonly<Record<ReferenceKind, number>>
  /** The references that need a choice, in document order. */
  readonly needsChoice: readonly ChoiceNeeded[]
  /** Nothing is missing and nothing needs a choice. */
  readonly ready: boolean
  readonly dryRun: boolean
  /** The target document's draft waiting for review for the revision, which creating replaces; `null` when none. */
  readonly pendingDraft: PendingDraft | null
  /** The draft the stored one replaced; `null` when nothing was stored or none was waiting. */
  readonly supersededDraftId: string | null
  /** The target document showing its new pending draft; `null` when nothing was stored. */
  readonly content: AppContent | null
}

export interface ContentInput {
  readonly name: string
  readonly langCode: string
  readonly data: unknown
  /** The target schema revision; the active one by default. */
  readonly schemaRevision?: number
}

export interface ContentPatch {
  readonly name?: string
  readonly langCode?: string
  /** A new document: a new content version for `schemaRevision`. Leave it out for a rename. */
  readonly data?: unknown
  readonly schemaRevision?: number
  /** The version the editor started from. */
  readonly basedOnVersionId?: string
}

// ── Schema definitions and versions (spec 013, contract v4 §2–§9) ────────────

/**
 * What a strict reference field may point at (contract §2.8): one grapheme sound is a `sound`; syllables and sentences
 * since Git Issue 114 (the API's spec 114). UI text is not a kind.
 */
export type ReferenceKind = 'grapheme' | 'word' | 'sound' | 'syllable' | 'sentence'
/** Rows per page of the library's list: the contract's default `limit`, sent explicitly. */
export const LIBRARY_PAGE_SIZE = 50

/** The canonical order (the API's `REFERENCE_KINDS`): compiled schemas, the builder and the picker follow it. */
export const REFERENCE_KINDS: readonly ReferenceKind[] = ['grapheme', 'word', 'sound', 'syllable', 'sentence']

/** A free-text string's picker hint (contract §2.4, v3's `x-cms-source`). */
export type PickFrom = 'grapheme' | 'word' | 'audio'
export const PICK_FROM: readonly PickFrom[] = ['grapheme', 'word', 'audio']

/** An enum value or a default of a union. */
export type ScalarValue = string | number | boolean

/** A node's own title and description (every node except `raw`). */
export interface Annotations {
  readonly title?: string
  readonly description?: string
}

export interface StringNode extends Annotations {
  readonly type: 'string'
  readonly minLength?: number
  readonly maxLength?: number
  readonly pattern?: string
  readonly default?: string
  readonly pickFrom?: readonly PickFrom[]
}

export interface IntegerNode extends Annotations {
  readonly type: 'integer'
  readonly minimum?: number
  readonly maximum?: number
  readonly default?: number
}

export interface NumberNode extends Annotations {
  readonly type: 'number'
  readonly minimum?: number
  readonly maximum?: number
  readonly default?: number
}

export interface BooleanNode extends Annotations {
  readonly type: 'boolean'
  readonly default?: boolean
}

export interface EnumNode extends Annotations {
  readonly type: 'enum'
  readonly values: readonly ScalarValue[]
  readonly default?: ScalarValue
}

/** A closed object: only its fields are allowed (contract §2.5). */
export interface ObjectNode extends Annotations {
  readonly type: 'object'
  readonly fields: readonly Field[]
}

/** Any key; listed keys use their own node, the others `values` (contract §2.6). */
export interface MapNode extends Annotations {
  readonly type: 'map'
  readonly values: DefinitionNode
  readonly fields?: readonly Field[]
}

export interface ArrayNode extends Annotations {
  readonly type: 'array'
  readonly items: DefinitionNode
  readonly minItems?: number
  readonly maxItems?: number
}

/** A strict reference: `{ type, id }` of one of `to` (contract §2.8). */
export interface ReferenceNode extends Annotations {
  readonly type: 'reference'
  readonly to: readonly ReferenceKind[]
}

export type UnionOption =
  | { readonly type: 'string'; readonly minLength?: number; readonly maxLength?: number; readonly pattern?: string }
  | { readonly type: 'integer'; readonly minimum?: number; readonly maximum?: number }
  | { readonly type: 'number'; readonly minimum?: number; readonly maximum?: number }
  | { readonly type: 'boolean' }

/** A value matching any of 2–4 primitive options (contract §2.9). */
export interface UnionNode extends Annotations {
  readonly type: 'union'
  readonly options: readonly UnionOption[]
  readonly default?: ScalarValue
}

/** Uses a named definition here (contract §2.10). */
export interface RefNode extends Annotations {
  readonly type: 'ref'
  readonly definition: string
  readonly pickFrom?: readonly PickFrom[]
}

/** A JSON Schema fragment kept as it is by an import (contract §2.11): read-only in the builder. */
export interface RawNode {
  readonly type: 'raw'
  readonly schema: JsonObject
}

export type DefinitionNode =
  | StringNode
  | IntegerNode
  | NumberNode
  | BooleanNode
  | EnumNode
  | ObjectNode
  | MapNode
  | ArrayNode
  | ReferenceNode
  | UnionNode
  | RefNode
  | RawNode

export type NodeType = DefinitionNode['type']

/** A field of an object or map: its wire key (any text), whether it is required, and its node (contract §2.3). */
export interface Field {
  readonly key: string
  readonly required: boolean
  readonly node: DefinitionNode
}

/** An app's schema as the CMS owns it (contract §2.1, `cms-definition/1`). */
export interface Definition {
  readonly format: 'cms-definition/1'
  readonly schemaVersion: string
  readonly root: ObjectNode | MapNode
  /** Named definitions, in order. */
  readonly definitions: Readonly<Record<string, DefinitionNode>>
}

export type ProblemSeverity = 'error' | 'warning' | 'strong-warning'

/** A definition error or warning (contract §7.1). */
export interface Problem {
  readonly code: string
  readonly severity: ProblemSeverity
  readonly message: string
  /** Instance path template (`/Levels/[]/Puzzles`, `""` = the root); absent when not tied to a place. */
  readonly path?: string
  /** JSON Pointer into the definition (`/definitions/stone`). */
  readonly at?: string
  readonly depth?: number
}

export type VersionBump = 'initial' | 'none' | 'patch' | 'minor' | 'major'

/** A breaking or additive change since the latest version (contract §3.4). */
export interface SchemaChange {
  readonly code: string
  readonly path: string
  /** Pointer into the new definition; absent for removals. */
  readonly at?: string
  readonly message: string
}

export interface VersionSuggestion {
  /** The latest version's `schemaVersion` (contract v5 §3.4; was `current`); `null` when the app has none. */
  readonly latest: string | null
  readonly bump: VersionBump
  readonly suggested: string
  readonly breakingChanges: readonly SchemaChange[]
  readonly additiveChanges: readonly SchemaChange[]
}

export type SchemaSource = 'builder' | 'import-upload' | 'import-app-url' | 'legacy'

/** Why a content blocks activating a schema version (contract v5 §8.1a). */
export type BlockingReason = 'missing-version' | 'previous-release-edit'

export interface BlockingContent {
  readonly contentId: string
  readonly name: string
  readonly langCode: string
  readonly reason: BlockingReason
}

/** Whether a version can be activated, and what blocks it (by name, language, id). */
export interface ActivationReadiness {
  readonly revision: number
  readonly active: boolean
  readonly ready: boolean
  readonly blocking: readonly BlockingContent[]
}

/** One activation of an app's schema version (contract v5 §8.1a). */
export interface SchemaActivation {
  readonly id: string
  readonly appId: string
  readonly revision: number
  readonly schemaVersion: string
  /** `null` for the app's first activation. */
  readonly previousRevision: number | null
  readonly activatedAt: string
  /** An email; `system` for the start-up import. */
  readonly activatedBy: string
}

export interface SchemaVersionSummary {
  readonly id: string
  readonly appId: string
  readonly revision: number
  readonly schemaVersion: string
  readonly source: SchemaSource
  readonly sourceUrl: string | null
  readonly createdAt: string
  readonly createdBy: string
  /** Contents with a live content version for this schema version (contract v5 §8.1). */
  readonly contentCount: number
  /** Contents without one: what blocks activating it. */
  readonly missingContentCount: number
  /** The app's schema in use (v5: replaces `current`). */
  readonly active: boolean
  /** The highest revision: what the builder edits from and numbers after. */
  readonly latest: boolean
}

export interface SchemaVersion extends SchemaVersionSummary {
  readonly definition: Definition
  /** The authoring schema (contract §5.1). */
  readonly compiled: JsonObject
  /** The schema of the documents the app receives (contract §5.2). */
  readonly publicSchema: JsonObject
  readonly warnings: readonly Problem[]
  readonly versionSuggestion: VersionSuggestion
}

/** The server's verdict on a definition, saving nothing (contract §8.1). */
export interface CheckResult {
  readonly ok: boolean
  readonly errors: readonly Problem[]
  readonly warnings: readonly Problem[]
  /** `null` when `ok` is false. */
  readonly compiled: JsonObject | null
  readonly publicSchema: JsonObject | null
  readonly versionSuggestion: VersionSuggestion
}

export type ImportedFrom = 'import-upload' | 'import-app-url'

export interface ImportResult extends CheckResult {
  readonly definition: Definition
  readonly source: ImportedFrom
  readonly sourceUrl: string | null
}

/**
 * Git Issue 119: the schema an engine upload's content-schema.json proposed for the app linked to the engine, read as an
 * import result (checked against the latest version when read) with where it came from. An admin saves it; nothing
 * else does.
 */
export interface SchemaProposal extends ImportResult {
  readonly appId: string
  /** The engine version (content item) whose ZIP held the file. */
  readonly contentItemId: string
  readonly engineSlug: string
  readonly uploadedBy: string
  readonly createdAt: string
}

/** What an import reads: an uploaded JSON Schema, or the app's own schema fetched once (contract §8.1). */
export type ImportSource = { readonly from: 'upload'; readonly schema: JsonObject } | { readonly from: 'app-url' }

export interface SaveSchemaInput {
  readonly definition: Definition
  /** The revision the admin started from; `null` for an app without a version. */
  readonly baseRevision: number | null
  readonly importedFrom?: { readonly source: ImportedFrom; readonly sourceUrl?: string }
}

/** Where a referenced grapheme, sound or word is used (contract §8.5). */
export interface Usage {
  readonly appId: string
  readonly appName: string
  readonly contentId: string
  readonly contentName: string
  readonly langCode: string
  /** The live content version that references the item (contract v5 §8.5). */
  readonly contentVersionId: string
  readonly schemaRevision: number
  readonly schemaVersion: string
  /** That schema version is the app's active one. */
  readonly active: boolean
  /** The kind is a plain string: the contract does not close the set, so an unknown kind shows as it came. */
  readonly references: readonly { readonly path: string; readonly type: string; readonly id: string }[]
}

export type OutdatedReason = 'changed' | 'missing' | 'wrong-language' | 'snapshot-stale'

/** A reference whose resolved snapshot no longer matches its target (contract §8.3). */
export interface OutdatedReference {
  readonly path: string
  readonly type: ReferenceKind
  readonly id: string
  readonly reason: OutdatedReason
}

// --- CLT-129: game asset requirements (cl-cms-express-api `/api/requirements`). ---

export type RequirementSeverity = 'blocking' | 'warning'

/**
 * The validation catalogue (D5). PIN A5: no "image required" yet (only letters have an image). `maxStones` was
 * added by CLT-129: the most stones (segments) a word may have, for word rules only.
 */
export type RequirementValidation =
  | { readonly type: 'audioRequired'; readonly severity: RequirementSeverity }
  | { readonly type: 'maxTextLength'; readonly severity: RequirementSeverity; readonly max: number }
  | { readonly type: 'maxStones'; readonly severity: RequirementSeverity; readonly max: number }

export type RequirementAssetType = 'grapheme' | 'phoneme' | 'syllable' | 'word' | 'sentence'

export interface RequirementFilter {
  readonly tag?: string
  readonly usedBy?: string
}

/** One line of a requirements list: which library items count, how many are needed, and their checks. */
export interface RequirementRule {
  readonly key: string
  readonly label: string
  readonly assetType: RequirementAssetType
  readonly filter: RequirementFilter
  readonly minCount: number
  /** Every matching item must pass, and `minCount` is a floor. Left out (or false) otherwise. */
  readonly allMustPass?: boolean
  readonly validations: readonly RequirementValidation[]
}

/** An engine's own list (`coreSlug` null), or one book's additions and replacements on top of it (D2). */
export interface RequirementScope {
  readonly engineSlug: string
  readonly coreSlug: string | null
}

export type RequirementSavedSource = 'admin' | 'import' | 'package'
export type RequirementListSource = RequirementSavedSource | 'built-in' | 'dry-run'

/** The list in use: the active version, or (an engine only) its built-in draft. */
export interface RequirementList extends RequirementScope {
  readonly revision: number | null
  readonly source: RequirementListSource
  readonly note: string
  readonly rules: readonly RequirementRule[]
  readonly savedAt: string | null
  readonly savedBy: string | null
}

export interface RequirementVersionSummary extends RequirementScope {
  readonly revision: number
  readonly note: string
  readonly source: RequirementSavedSource
  readonly active: boolean
  readonly savedAt: string
  readonly savedBy: string
  readonly ruleCount: number
}

export interface RequirementVersion extends Omit<RequirementVersionSummary, 'ruleCount'> {
  readonly rules: readonly RequirementRule[]
}

export interface RequirementImport extends RequirementVersion {
  /** False when the file's rules equal one of the list's versions (the one returned), so nothing was saved. */
  readonly created: boolean
}

export type RequirementLogEntry =
  | {
      readonly action: 'saved'
      readonly at: string
      readonly by: string
      readonly revision: number
      readonly source: RequirementSavedSource
      readonly note: string
    }
  | {
      readonly action: 'activated'
      readonly at: string
      readonly by: string
      readonly revision: number
      readonly previousRevision: number | null
    }

export type RequirementStatus = 'complete' | 'warnings' | 'blocking'

export interface RequirementFailure {
  readonly id: string
  readonly key: string
  readonly text: string
  /** Each failed check, with what it measured: characters, stones (0: not split yet), or null for audio. */
  readonly failed: readonly {
    readonly type: RequirementValidation['type']
    readonly severity: RequirementSeverity
    readonly measured: number | null
  }[]
}

export interface RequirementRuleResult {
  readonly key: string
  readonly label: string
  readonly assetType: RequirementAssetType
  readonly needed: number
  /** The rule requires every matching item to pass (`needed` is then at least `matching`). */
  readonly allMustPass: boolean
  readonly matching: number
  readonly passing: number
  readonly short: number
  readonly status: RequirementStatus
  readonly failures: readonly RequirementFailure[]
  /** The engine's rule, or the book's (an added or replacing rule). */
  readonly origin: 'engine' | 'core'
  /** A book's rule that takes the place of the game's rule with the same key. False for every other rule. */
  readonly replaces: boolean
  /** Why the rule matched nothing although items may exist: its "used by" app no longer exists. */
  readonly note: string | null
}

export interface RequirementListRef {
  readonly revision: number | null
  readonly source: RequirementListSource
}

/**
 * The overall answer: the worst rule's status, or `no-requirements` when neither the game nor the book has a list in
 * use. No list is an answer, not an error.
 */
export type RequirementCheckStatus = RequirementStatus | 'no-requirements'

export interface RequirementCheck extends RequirementScope {
  readonly languageCode: string
  readonly engineList: RequirementListRef | null
  readonly coreList: RequirementListRef | null
  readonly status: RequirementCheckStatus
  readonly rules: readonly RequirementRuleResult[]
}

// --- CLT-130: a language's asset set and its apps' checks (cl-cms-express-api `GET /api/languages/{code}/assets`). ---

/** One language-library asset a language's published apps use (by key, never by id). */
export interface LanguageAsset {
  /** The library key `<language>.<type>.<slug>`. */
  readonly key: string
  readonly type: RequirementAssetType
  /** Bytes of its stored files (a letter: its picture and all its sounds); 0 without a file; null when a size isn't known. */
  readonly size: number | null
}

/** The download-size estimate of a language's asset set: library assets only. */
export interface LanguageAssetEstimate {
  /** The sum of the known sizes. */
  readonly bytes: number
  /** Assets whose size isn't known yet (stored before sizes were kept): counted, never guessed. */
  readonly unknownSizes: number
  /** What the estimate leaves out. */
  readonly note: string
}

/** One rule of an app's check: its counts and status, with the failing items by key. */
export interface LanguageAssetRule
  extends Pick<RequirementRuleResult, 'key' | 'label' | 'assetType' | 'needed' | 'matching' | 'passing' | 'short' | 'status' | 'note'> {
  readonly failing: readonly Omit<RequirementFailure, 'id'>[]
}

/** The check's overall status, or `check-failed` when it couldn't run (the check informs only). */
export type LanguageAppCheckStatus = RequirementCheckStatus | 'check-failed'

/** Required versus available for one app the language publishes. */
export interface LanguageAppAssetCheck {
  readonly appId: string
  readonly engine: string
  readonly book: string | null
  readonly title: string
  readonly status: LanguageAppCheckStatus
  /** Why the check couldn't run; null otherwise. */
  readonly message: string | null
  readonly rules: readonly LanguageAssetRule[]
}

/** A language's asset set, its download estimate, and the check of each app it publishes. */
export interface LanguageAssets {
  readonly langCode: string
  /** True when Publish writes this language's file: the language is Active with at least one published app. */
  readonly published: boolean
  /** Sorted by key. */
  readonly assets: readonly LanguageAsset[]
  readonly estimate: LanguageAssetEstimate
  /** The apps the language publishes, in display order. */
  readonly apps: readonly LanguageAppAssetCheck[]
}

export interface RequirementSaveInput {
  readonly note: string
  readonly rules: readonly RequirementRule[]
  /** The latest version the editor started from, or null for a list's first version (the API refuses a stale one). */
  readonly baseRevision: number | null
}

/**
 * What became of an engine or book ZIP's asset-requirements.json when it was uploaded: none in the ZIP; saved as a
 * version waiting for an admin; unchanged (it equals the version named); invalid, or an error while saving it (why).
 */
export type RequirementsUploadNotice =
  | { readonly outcome: 'none' }
  | { readonly outcome: 'saved' | 'unchanged'; readonly revision: number }
  | { readonly outcome: 'invalid' | 'error'; readonly message: string }

/**
 * Git Issue 119: what became of an engine ZIP's content-schema.json. `proposed`: kept as the linked app's proposal (an
 * admin saves it); `unchanged`: equal to that app's latest revision, nothing kept; `unlinked`: no app is linked to the
 * engine, nothing kept.
 */
export type SchemaUploadNotice =
  | { readonly outcome: 'none' | 'unlinked' }
  | { readonly outcome: 'proposed'; readonly appId: string }
  | { readonly outcome: 'unchanged'; readonly appId: string; readonly revision: number }
  | { readonly outcome: 'invalid' | 'error'; readonly message: string }

/**
 * An engine or book upload's answer: the stored item, and what became of the ZIP's requirements file and (engines
 * only) its schema file (null: none read).
 */
export interface PackageUploadResult {
  readonly item: InventoryItem
  readonly requirements: RequirementsUploadNotice | null
  readonly schema: SchemaUploadNotice | null
}

// ── Revisions: the v2 Publish (spec 021, CLT-211; the API's spec 032) ──────

/** A publish attempt's state. Failed attempts take numbers too, so the live number can jump (3 → 5). */
export type RevisionState = 'running' | 'published' | 'failed'

export interface RevisionSummary {
  readonly languageCount: number
  readonly appCount: number
}

/**
 * A warning stored on a revision: `CDN_PURGE_FAILED`, `PROVENANCE_NOT_RECORDED` (Git Issue 58), or `RESTORED_INACTIVE_LANGUAGE` with its `langCode` (a rollback put
 * back a language that isn't active in the CMS, spec 025); others are kept as text.
 */
export interface RevisionWarning {
  readonly code: string
  readonly message: string
  /** The restored language (`RESTORED_INACTIVE_LANGUAGE`) or the one not recorded (`PROVENANCE_NOT_RECORDED`); `null` or absent otherwise. */
  readonly langCode?: string | null
}

/** A publish attempt (`POST /api/revisions`'s 201, `GET /api/revisions/live`'s `live`). */
export interface Revision {
  readonly number: number
  readonly state: RevisionState
  /** The editor's email. */
  readonly startedBy: string
  readonly startedAt: string
  readonly finishedAt: string | null
  /** `null` while running or when it failed before counting. */
  readonly summary: RevisionSummary | null
  readonly warnings: readonly RevisionWarning[]
  /** The revision a rollback put back (spec 025); `null` for a publish, and when the API doesn't send it yet. */
  readonly rollbackOf: number | null
}

/** A publish started less than 10 minutes ago that is still running. */
export interface RunningRevision {
  readonly number: number
  /** The editor's email (no display name, by decision). */
  readonly startedBy: string
  readonly startedAt: string
  /** When the 10-minute rule frees the slot. */
  readonly releasesAt: string
}

/** `GET /api/revisions/live`: `live` is null before the first publish; `running` is null when none runs. */
export interface LiveRevision {
  readonly live: Revision | null
  readonly running: RunningRevision | null
}

/** One file a publish found missing (422 `MISSING_FILES`); `kind` is `lang-pack`, `engine-pack`, `core-pack` or `icon`. */
export interface MissingFile {
  readonly path: string
  readonly kind: string
  readonly langCode: string | null
  readonly appId: string | null
  readonly engine: string | null
  readonly packId: string | null
}

// ── Revisions: preview, history and rollback (spec 025, CLT-222; the API's spec 036) ──

/** A revision in the history: a failed one carries its error's code and message. */
export interface RevisionListItem extends Revision {
  readonly error: { readonly code: string; readonly message: string } | null
}

/** `GET /api/revisions`: one page, highest number first; `total` counts every revision. */
export interface RevisionList {
  readonly items: readonly RevisionListItem[]
  readonly total: number
  readonly limit: number
  readonly offset: number
}

/** `GET /api/revisions/{number}`: its files in write order; `json` only when an admin asked for it. */
export interface RevisionDetail extends RevisionListItem {
  readonly files: readonly { readonly path: string; readonly json?: unknown }[]
}

/** How a language or an app differs between the live files and the ones a publish would write. */
export type RevisionChangeKind = 'added' | 'dropped' | 'changed'

/**
 * Why a published language would leave: draft or retired now, no publishable app, deleted from the CMS, or (Git Issue
 * 122) its language manifest is in Development.
 */
export type RevisionDropReason = 'not-active' | 'no-visible-apps' | 'deleted' | 'manifest-in-development'

export type RevisionPackKind = 'engine' | 'core' | 'lang'

/** One side of a pack change: the content item id and, when the CMS still has it, its version. */
export interface RevisionPackSide {
  readonly id: string
  readonly version: number | null
}

/** The pack of one kind an app uses changed; a `null` side means the app had, or will have, none of that kind. */
export interface RevisionPackChange {
  readonly kind: RevisionPackKind
  readonly from: RevisionPackSide | null
  readonly to: RevisionPackSide | null
}

export interface RevisionAppChange {
  readonly appId: string
  /** The title app users get (the old one for a dropped app). */
  readonly title: string
  readonly change: RevisionChangeKind
  readonly titleChange: { readonly from: string; readonly to: string } | null
  readonly packs: readonly RevisionPackChange[]
  /** Other changed fields: `engine`, `book`, `url`, `orientation`, `userType`, `cacheable`, `icon`. */
  readonly fields: readonly string[]
}

export interface RevisionLanguageChange {
  readonly langCode: string
  readonly change: RevisionChangeKind
  /** Only for a dropped language. */
  readonly reason: RevisionDropReason | null
  /** Changed index fields (`name`, `nativeName`, `englishName`, `script`, `direction`) and `assets`. */
  readonly fields: readonly string[]
  /** Added, dropped and changed apps: new order first, then the dropped ones. */
  readonly apps: readonly RevisionAppChange[]
  /** The old and new app order, when it changed. */
  readonly order: { readonly from: readonly string[]; readonly to: readonly string[] } | null
}

/** A pack a problem names. */
export interface RevisionPackRef {
  readonly id: string
  readonly kind: RevisionPackKind
  readonly version: number
}

/** Why an app switched on in an active language can't be published; an unknown code is kept by its code alone. */
export type RevisionAppProblem =
  | { readonly code: 'missing-runtime'; readonly missing: 'engine-pack' | 'engine-record' }
  | { readonly code: 'invalid-engine-settings'; readonly field: string; readonly reason: string }
  | { readonly code: 'missing-book-pack'; readonly bookSlug: string }
  | { readonly code: 'missing-icon'; readonly pack: RevisionPackRef }
  | { readonly code: 'pack-not-ready'; readonly pack: RevisionPackRef }
  | { readonly code: 'other'; readonly sent: string }

export interface RevisionPreviewProblem {
  readonly langCode: string
  readonly appId: string
  readonly problem: RevisionAppProblem
}

/** `GET /api/revisions/preview`: what a publish now would change; nothing is written or recorded. */
export interface RevisionPreview {
  /** The live revision compared against; `null` before the first publish. */
  readonly comparedTo: { readonly number: number; readonly rollbackOf: number | null } | null
  /** What a publish now would make live. */
  readonly summary: RevisionSummary
  /** At least one language would be published and something changed. */
  readonly anythingToPublish: boolean
  readonly changes: readonly RevisionLanguageChange[]
  readonly problems: readonly RevisionPreviewProblem[]
}

/*
 * Spec 024 (CLT-214): a language's app list, as the API's CLT-213 routes answer it (`/api/languages/:code/apps`,
 * cl-cms-express-api spec 029/035). See specs/024-language-apps/contracts/language-apps-api.md.
 */

/** An app's state in one language. On devices `off` and `removed` are the same (not published); removed apps leave the order. */
export type AppState = 'on' | 'off' | 'removed'
export const APP_STATES: readonly AppState[] = ['on', 'off', 'removed']

/** One pack version, as a problem names it. */
export interface AppPackRef {
  readonly id: string
  readonly kind: ItemKind
  readonly version: number
}

/**
 * Why an app cannot be published. An open union (the API may add codes): an unknown code is kept as `other` with its
 * code, and shown generically.
 */
export type AppProblem =
  | { readonly code: 'missing-runtime'; readonly missing: 'engine-pack' | 'engine-record' }
  | { readonly code: 'invalid-engine-settings'; readonly field: string; readonly reason: string }
  | { readonly code: 'missing-book-pack'; readonly bookSlug: string }
  | { readonly code: 'missing-icon'; readonly pack: AppPackRef }
  | { readonly code: 'pack-not-ready'; readonly pack: AppPackRef }
  | { readonly code: 'other'; readonly unknownCode: string }

/** A pack version that goes live with the app; `size` is null while it has no public files. */
export interface ChosenPack {
  readonly kind: ItemKind
  readonly id: string
  readonly version: number
  readonly size: number | null
}

/** One app of a language (the engine settings of the answer are not read by the CMS). */
export interface LanguageApp {
  /** `<engine>` or `<engine>:<book>`. */
  readonly appKey: string
  readonly appId: string
  readonly engineSlug: string
  readonly bookSlug: string | null
  readonly state: AppState
  readonly title: string
  readonly defaultTitle: string
  readonly isDefaultTitle: boolean
  /** The saved order, or null (automatic). */
  readonly order: number | null
  /** Engine, core (book apps) and language: only the slots that have a version. */
  readonly packs: readonly ChosenPack[]
  /** Whether the chosen language pack has an icon. */
  readonly hasIcon: boolean
  readonly problems: readonly AppProblem[]
  /** Publish will ship it: state `on` and no problem. */
  readonly visible: boolean
}

/** `GET /api/languages/:code/apps` and every change's answer: the apps in list order. */
export interface LanguageAppList {
  readonly langCode: string
  readonly apps: readonly LanguageApp[]
  readonly visibleCount: number
  /**
   * Git Issue 124: the language manifest the list is (the API's Git Issue 121), its version and state (Git Issue 122);
   * null when the language has none.
   */
  readonly manifest?: LanguageAppsManifest | null
}

/** Git Issue 124: which language manifest a language's app list is. */
export interface LanguageAppsManifest {
  readonly id: string
  readonly version: number
  /** Null from an API from before manifest states (the API's Git Issue 122): the tab then shows no state and no QA lock. */
  readonly state: GameManifestState | null
}

/*
 * Git Issue #46 (F6): the activity library, as the API's `/api/activity-library` routes answer it (cl-cms-express-api
 * spec 041, `docs/openapi.yaml` tag `activity-library`). Read only. See specs/046-activity-library/data-model.md.
 */

/** `game` for an engine without a core level; `book-player` for one with it (its cores are books). */
export type ActivityKind = 'game' | 'book-player'
export const ACTIVITY_KINDS: readonly ActivityKind[] = ['game', 'book-player']

/** One uploaded version of a tier (one content item). */
export interface TierVersion {
  readonly id: string
  readonly version: number
  readonly versionNotes: string
  /** The ZIP's size, in bytes. */
  readonly size: number
  /** The extracted pack's size and file count; null while not known. */
  readonly packBytes: number | null
  readonly fileCount: number | null
  readonly hasIcon: boolean
  readonly uploadedBy: string | null
  readonly createdAt: string
}

/** A tier's version count and its newest version, or null when it has none (Publish ships the pinned versions, Git Issue 148). */
export interface TierSummary {
  readonly count: number
  readonly newest: TierVersion | null
}

/** One language tier: the lang packs of one game, or of one book, in one language. */
export interface ActivityLanguage {
  readonly langCode: string
  /** Null when the language is not in the languages list. */
  readonly languageDisplayName: string | null
  readonly lang: TierSummary
}

/** A book of a book player: a core record, a reserved core slug, or uploads under its slug. */
export interface ActivityBook {
  readonly slug: string
  /** The core record's title, else the slug. */
  readonly title: string
  /** True when it has a core record. */
  readonly initialized: boolean
  readonly core: TierSummary
  readonly languages: readonly ActivityLanguage[]
}

/** An engine: a record, a reserved slug, or uploads under its slug. */
export interface ActivityEngine {
  readonly slug: string
  /** The record's title, else the slug. */
  readonly title: string
  readonly kind: ActivityKind
  /** True when it has an engine record. */
  readonly initialized: boolean
  readonly engine: TierSummary
  /** A book player's books, by title. */
  readonly books: readonly ActivityBook[]
  /** A game's languages, by name. */
  readonly languages: readonly ActivityLanguage[]
}

/** `GET /api/activity-library`: every engine, by title. */
export interface ActivityLibrary {
  readonly engines: readonly ActivityEngine[]
}

/** A requirements list in force: where it comes from, its revision (null for the built-in draft) and its rule count. */
export interface RequirementsSummary {
  readonly source: RequirementListSource
  readonly revision: number | null
  readonly ruleCount: number
}

/** An engine's settings (editors change them on Content versions). `userType` is free text in the API. */
export interface EngineSettings {
  readonly orientation: Orientation
  readonly userType: string
  readonly cacheable: boolean
  readonly urlTemplate: string
}

/** A book with every core version and its own requirements list (applied on top of the engine's). */
export interface ActivityBookDetail extends ActivityBook {
  /** Newest first. */
  readonly versions: readonly TierVersion[]
  readonly requirements: RequirementsSummary | null
}

/** `GET /api/activity-library/{engine}`. */
export interface ActivityEngineDetail extends Omit<ActivityEngine, 'books'> {
  /** Null while the engine is not initialized. */
  readonly settings: EngineSettings | null
  /** Every engine version, newest first. */
  readonly versions: readonly TierVersion[]
  /** The engine's list in force (its active version or built-in draft); null when none. */
  readonly requirements: RequirementsSummary | null
  readonly books: readonly ActivityBookDetail[]
}

/** The language's app for the activity: whether and how the next Publish ships it. */
export interface ActivityLangApp {
  readonly appKey: string
  readonly state: AppState
  readonly title: string
  readonly visible: boolean
  readonly problems: readonly AppProblem[]
  readonly packs: readonly ChosenPack[]
}

/** `GET /api/activity-library/{engine}/languages/{code}[?book=]`: one language tier. */
export interface ActivityLangDetail {
  readonly engine: { readonly slug: string; readonly title: string; readonly kind: ActivityKind }
  /** The book of a book player's tier; null for a game's. */
  readonly book: { readonly slug: string; readonly title: string } | null
  readonly language: { readonly code: string; readonly displayName: string | null }
  /** Every lang version, newest first. */
  readonly versions: readonly TierVersion[]
  /** Null when the language has no app entry for the activity. */
  readonly app: ActivityLangApp | null
  /** The library check of the app in the language; null when the language is unknown or has no app entry. */
  readonly library: LanguageAppAssetCheck | null
}

/*
 * Git Issue 111 (R-51): the Home page summary, `GET /api/home/summary` (the API's `src/features/home/home.types.ts`,
 * DEVSPEC section 38). A read model: nothing here is stored.
 */

/** The four numbers at the top of the Home page. */
export interface HomeCounts {
  readonly languages: Readonly<Record<LanguageStatus, number>>
  /** Library items (the five game types) without a recording, over the languages that are not retired. */
  readonly missingAudio: number
  /** UI text strings missing, draft or out of date, over the UI text audit's languages. */
  readonly uiTextNotApproved: number
  /** Apps switched on in an Active language that have at least one problem. */
  readonly appsThatCannotPublish: number
}

/** An app switched on in an Active language that cannot be published, and why. */
export interface HomeAppProblem {
  readonly langCode: string
  readonly appId: string
  readonly title: string
  readonly problems: readonly AppProblem[]
}

/** A visible app whose library check is short (`blocking`) or could not run (`check-failed`). */
export interface HomeShortCheck {
  readonly langCode: string
  readonly appId: string
  readonly title: string
  readonly status: 'blocking' | 'check-failed'
  /** Why the check could not run; null otherwise. */
  readonly message: string | null
}

/** A language with UI text strings missing or out of date. */
export interface HomeUiTextGap {
  readonly langCode: string
  readonly displayName: string
  readonly missing: number
  readonly outOfDate: number
}

export interface HomeAttention {
  readonly appProblems: readonly HomeAppProblem[]
  readonly shortChecks: readonly HomeShortCheck[]
  readonly uiText: readonly HomeUiTextGap[]
}

/** The live revision as the publish card shows it. */
export interface HomeLiveRevision {
  readonly number: number
  /** When the Publish (or rollback) finished. */
  readonly publishedAt: string | null
  /** The email of the person who started it. */
  readonly publishedBy: string
  readonly rollbackOf: number | null
  readonly summary: RevisionSummary | null
}

export interface HomeRunningPublish {
  readonly number: number
  readonly startedBy: string
  readonly startedAt: string
}

/** One language a Publish now would add, drop or change, with the number of its app changes. */
export interface HomePendingChange {
  readonly langCode: string
  readonly change: RevisionChangeKind
  readonly reason: RevisionDropReason | null
  readonly apps: number
}

export interface HomePending {
  readonly comparedTo: { readonly number: number; readonly rollbackOf: number | null } | null
  readonly summary: RevisionSummary
  readonly anythingToPublish: boolean
  readonly changes: readonly HomePendingChange[]
}

export interface HomePublish {
  readonly live: HomeLiveRevision | null
  readonly running: HomeRunningPublish | null
  /** Null when the preview failed with an API error; `pendingError` says why. */
  readonly pending: HomePending | null
  readonly pendingError: { readonly code: string; readonly message: string } | null
}

/** The number of a language's visible apps' checks in each status. */
export interface HomeCheckCounts {
  readonly complete: number
  readonly warnings: number
  readonly blocking: number
  readonly noRequirements: number
  readonly checkFailed: number
}

/** A part of a language's row that could not be read (the error is in the server log). */
export type HomeLanguagePart = 'library' | 'checks'
export const HOME_LANGUAGE_PARTS: readonly HomeLanguagePart[] = ['library', 'checks']

/** One row of the language readiness table: a language that is not retired. */
export interface HomeLanguageReadiness {
  readonly code: string
  readonly displayName: string
  readonly status: LanguageStatus
  /** Null when the language's library summary could not be read (`failed` names `library`). */
  readonly library: { readonly items: number; readonly missingAudio: number } | null
  /** Null for English (the source) and any language the UI text audit leaves out. */
  readonly uiText: {
    readonly total: number
    readonly approved: number
    readonly draft: number
    readonly missing: number
    readonly outOfDate: number
  } | null
  /** `published`: apps in the language's file of the live revision; `total`: its apps that are not removed. */
  readonly apps: { readonly published: number; readonly total: number }
  /** When `failed` names `checks`, the visible apps are counted as `checkFailed`. */
  readonly checks: HomeCheckCounts
  readonly failed: readonly HomeLanguagePart[]
}

/** `GET /api/home/summary`. */
export interface HomeSummary {
  readonly counts: HomeCounts
  readonly attention: HomeAttention
  readonly publish: HomePublish
  readonly languages: readonly HomeLanguageReadiness[]
}

// ── Manifests (Git Issue 123; the API's Git Issue 121, `/api/game-manifests`) ──

/** `language`: the one manifest each language has, which Publish ships; the others are for studies and pilots. */
export type GameManifestPurpose = 'language' | 'study' | 'pilot' | 'other'

export const GAME_MANIFEST_PURPOSES: readonly GameManifestPurpose[] = ['language', 'study', 'pilot', 'other']

/**
 * Git Issue 122 (R-55): `development` (new manifests; can be changed; Publish skips it), `qa` (promoted; cannot be
 * changed), `production` (published, or there before states; can be changed, the change ships at the next Publish).
 */
export type GameManifestState = 'development' | 'qa' | 'production'

export const GAME_MANIFEST_STATES: readonly GameManifestState[] = ['development', 'qa', 'production']

/** A manifest without its games. People are emails; `system` for the manifests the CMS made itself. */
export interface GameManifestSummary {
  readonly id: string
  readonly purpose: GameManifestPurpose
  /** Git Issue 122: Development, QA or Production; only promote, move back and Publish change it. */
  readonly state: GameManifestState
  readonly langCode: string
  readonly name: string
  readonly description: string
  /** Raised by one by every change that changes something; writes send it back as `expectedVersion`. */
  readonly version: number
  readonly entryCount: number
  /** Games that are on and have no problem (they ship). */
  readonly visibleCount: number
  /** Games with at least one problem. */
  readonly problemCount: number
  readonly createdAt: string
  readonly createdBy: string
  readonly updatedAt: string
  readonly updatedBy: string
}

/** One part of a game in a manifest: the version it pins and the newest version of that part. */
export interface ManifestPart {
  readonly kind: ItemKind
  /** Null when nothing is pinned or the pinned version is gone. `ready`: its pack is stored. */
  readonly pinned: { readonly id: string; readonly version: number; readonly ready: boolean } | null
  readonly newest: { readonly id: string; readonly version: number } | null
  /** The newest is another version the API's live-version rule prefers to the pinned one. */
  readonly newerAvailable: boolean
}

/** An entry's problems: the language app list's, plus a pinned version that no longer exists. */
export type ManifestProblem = AppProblem | { readonly code: 'pinned-version-missing'; readonly kind: ItemKind; readonly itemId: string }

/** A game's asset check against the language library (`include=checks`). */
export interface ManifestCheck {
  readonly status: LanguageAppCheckStatus
  readonly message: string | null
}

/** One game of a manifest, in position order. */
export interface GameManifestEntry {
  /** `<engine>` or `<engine>:<book>`. */
  readonly appKey: string
  readonly appId: string
  readonly engine: string
  readonly book: string | null
  readonly position: number
  readonly title: string
  readonly defaultTitle: string
  readonly isDefaultTitle: boolean
  readonly enabled: boolean
  /** Engine, book (book games only) and language pack, in that order (the API's `packs`). */
  readonly parts: readonly ManifestPart[]
  readonly hasIcon: boolean
  readonly problems: readonly ManifestProblem[]
  /** On and no problem: it ships. */
  readonly visible: boolean
  /** Null when the answer carries no check. */
  readonly check: ManifestCheck | null
}

/** Git Issue 116: a new manifest. The page offers study, pilot and other; the API refuses `language` (422 `LANGUAGE_PURPOSE`). */
export interface GameManifestInput {
  readonly purpose: GameManifestPurpose
  readonly langCode: string
  /** Trimmed by the API, 1 to 200 characters. */
  readonly name: string
  /** At most 2000 characters. */
  readonly description?: string
}

/** Git Issue 116: a rename and/or a new description. */
export interface GameManifestChange {
  readonly name?: string
  readonly description?: string
}

/** Git Issue 116: switch a game on or off and/or set its title (null, empty or spaces only: the default title). */
export interface GameManifestEntryChange {
  readonly enabled?: boolean
  readonly title?: string | null
}

/** A game with a ready language pack in the language that the manifest does not list, with what adding would pin. */
export interface AvailableGame {
  readonly appKey: string
  readonly engine: string
  readonly book: string | null
  readonly defaultTitle: string
  readonly newest: readonly { readonly kind: ItemKind; readonly id: string; readonly version: number }[]
}

export interface GameManifest extends GameManifestSummary {
  readonly entries: readonly GameManifestEntry[]
  readonly available: readonly AvailableGame[]
}

// ── Git Issue 65: groups (`/api/groups`) ──

/** A closed group keeps its code and its manifests, and takes no change until it is reopened. */
export type GroupStatus = 'open' | 'closed'

export const GROUP_STATUSES: readonly GroupStatus[] = ['open', 'closed']

/** The manifest a group gets for a language, with the manifest's name, purpose, state and version as they are now. */
export interface GroupManifest {
  readonly langCode: string
  readonly manifestId: string
  readonly name: string
  readonly purpose: GameManifestPurpose
  readonly state: GameManifestState
  readonly version: number
  readonly givenAt: string
  readonly givenBy: string
}

/** A named audience; a language it does not list gets the normal content. It holds nobody's name or device (R-43). */
export interface Group {
  readonly id: string
  /** Never changes, and is never used again. */
  readonly code: string
  readonly name: string
  readonly description: string
  readonly status: GroupStatus
  /** Raised by one by every change that changes something; writes send it back as `expectedVersion`. */
  readonly version: number
  /** By language code; at most one per language. */
  readonly manifests: readonly GroupManifest[]
  readonly createdAt: string
  readonly createdBy: string
  readonly updatedAt: string
  readonly updatedBy: string
}

export interface GroupInput {
  /** 3 to 32 lower-case letters, digits and single hyphens between them. */
  readonly code: string
  /** Trimmed by the API, 1 to 200 characters. */
  readonly name: string
  /** At most 2000 characters. */
  readonly description?: string
}

export interface GroupChange {
  readonly name?: string
  readonly description?: string
  readonly status?: GroupStatus
}

// ── Git Issue 62: review assignments (`/api/review-assignments`) ──

/** What each item of an assignment is asked about. */
export const REVIEW_CHECKLISTS = ['text-audio', 'audio', 'text'] as const
export type ReviewChecklist = (typeof REVIEW_CHECKLISTS)[number]

/** `overdue`: not done, and its due day (UTC) has ended. */
export const REVIEW_ASSIGNMENT_STATES = ['open', 'overdue', 'done', 'cancelled'] as const
export type ReviewAssignmentState = (typeof REVIEW_ASSIGNMENT_STATES)[number]

/** Yes, Problem and "I can't check this". */
export const REVIEW_VERDICTS = ['ok', 'problem', 'skipped'] as const
export type ReviewVerdict = (typeof REVIEW_VERDICTS)[number]

/** The most items one assignment holds. */
export const REVIEW_ASSIGNMENT_MAX_ITEMS = 500

/** Someone who can be assigned a review. */
export interface AssignableReviewer {
  readonly id: string
  readonly email: string
}

export interface ReviewAssignment {
  readonly id: string
  readonly language: string
  readonly title: string
  readonly checklist: ReviewChecklist
  /** `null` for a contributor. `canReview` is false once the person was removed or is no longer an editor. */
  readonly reviewer: (AssignableReviewer & { readonly canReview: boolean }) | null
  /** `YYYY-MM-DD`. */
  readonly dueOn: string
  readonly state: ReviewAssignmentState
  /** Counted in items: all, those with every check answered, those with a problem. */
  readonly progress: { readonly items: number; readonly done: number; readonly problems: number }
  readonly createdAt: string
  /** `null` for a contributor. */
  readonly createdBy: string | null
}

export interface ReviewCheck {
  readonly id: string
  readonly subject: 'text' | 'recording'
  /** The letter's sound whose recording it is about. */
  readonly soundId: string | null
  /** `null` while the check is open. */
  readonly verdict: ReviewVerdict | null
  readonly comment: string | null
  readonly answeredAt: string | null
  /** Email, for editors only: who gave the answer, who need not be the reviewer any more. */
  readonly answeredBy: string | null
}

export interface ReviewAssignmentItem {
  readonly assetId: string
  readonly type: RecordedType
  /** The text now; a deleted item's last one. */
  readonly text: string
  readonly deleted: boolean
  readonly checks: readonly ReviewCheck[]
}

export interface ReviewAssignmentWithItems extends ReviewAssignment {
  readonly items: readonly ReviewAssignmentItem[]
}

/** An item as it is now, with what it serves. */
export interface ReviewAssignmentItemDetail extends ReviewAssignmentItem {
  readonly gloss: string | null
  readonly imageUrl: string | null
  /** Names the content an answer is about; `null` for a deleted item. */
  readonly contentMarker: string | null
  /** Its content changed after its review status was set. */
  readonly changedSince: boolean
  /**
   * `label`: the phoneme of a letter's sound. `changedSince`: as the item's, for the recording's own status. `fileUrl`: `null`
   * when the file is not on the API, so it isn't played.
   */
  readonly recordings: readonly {
    readonly soundId: string | null
    readonly label: string | null
    readonly audioVersionId: string
    readonly changedSince: boolean
    readonly fileUrl: string | null
  }[]
}

export interface ReviewAssignmentQuery {
  readonly language?: string
  /** A person's user id, or `me`. */
  readonly reviewer?: string
  readonly state?: ReviewAssignmentState
  readonly limit: number
  readonly offset: number
}

export interface ReviewAssignmentInput {
  readonly language: string
  /** A range of the library's order, by text, both ends included, of the items in `review` when it is given: a state, or `changed` since their review. */
  readonly selection: { readonly type: RecordedType; readonly review?: ReviewState | 'changed'; readonly from: number; readonly to: number }
  readonly checklist: ReviewChecklist
  readonly reviewerId: string
  readonly dueOn: string
  /** The API makes one when there is none. */
  readonly title?: string
}

export interface CreatedReviewAssignment {
  readonly assignment: ReviewAssignment
  /** Items of the selection without a recording, which an audio-only checklist leaves out. */
  readonly leftOut: number
}

export interface ReviewAssignmentChange {
  readonly title?: string
  readonly dueOn?: string
  readonly reviewerId?: string
  /** There is no way back. */
  readonly cancelled?: true
}

export interface ReviewAnswer {
  readonly verdict: ReviewVerdict
  /** At most 500 characters; required for `problem` and `skipped`. */
  readonly comment?: string
  /** The item as it was read; not needed to skip. */
  readonly contentMarker?: string
  /** The recording that was heard, for a check of one. */
  readonly audioVersionId?: string
}

// ── Git Issue 171: the audit log (the API's Git Issues 63 and 118) ──

/** How a change was made: signed in to the CMS, a token on REST, or an AI client's tool. */
export type AuditVia = 'session' | 'bearer' | 'mcp'
export type AuditOutcome = 'succeeded' | 'failed' | 'refused'

/** What a `change` entry adds: which operation and which records, never what was sent. */
export interface AuditChange {
  readonly via: AuditVia
  /** `PATCH /api/words/{id}`, or the MCP tool's name. */
  readonly operation: string
  /** The address of the request; null for MCP. */
  readonly path: string | null
  readonly records: readonly string[]
  /** The HTTP status; null for MCP. */
  readonly status: number | null
  /** The token's id, never its value; null when signed in. */
  readonly tokenId: string | null
  /** What it did to a person's access; null when it did nothing to it, or the API kept none (before Git Issue 178). */
  readonly access: AccessChange | null
}

/** Git Issue 178: a person's access before and after a change; null where they had, or have, none. */
export interface AccessChange {
  readonly before: UserAccess | null
  readonly after: UserAccess | null
}

export interface UserAccess {
  /** A `Role`; open, so a newer API's role still shows. */
  readonly role: string
  /** Language codes; none for staff. */
  readonly reviewLanguages: readonly string[]
}

export interface AuditEntry {
  readonly id: string
  /** `publish`, `rollback`, `promote`, `demote` or `change`; open, so a newer API's kind still shows. */
  readonly kind: string
  readonly outcome: AuditOutcome
  readonly at: string
  /** The email is the one they had then. */
  readonly actor: { readonly userId: string; readonly email: string }
  readonly revision: number | null
  readonly rollbackOf: number | null
  readonly languages: readonly string[]
  readonly manifests: readonly { readonly langCode: string; readonly manifestId: string; readonly version: number }[]
  readonly reason: { readonly code: string; readonly message: string } | null
  /** `change` entries only. */
  readonly change: AuditChange | null
  /** The part of the CMS it is about; open like `kind`, null when the API can't tell. */
  readonly recordType: string | null
  /**
   * The people among `change.records`, by user id, with their email as it is when the log is read (Git Issue 200);
   * absent from an API from before it.
   */
  readonly people?: readonly { readonly userId: string; readonly email: string }[]
}

/** The kinds of record the API's `recordType` filter takes; it answers 400 for any other. */
export const AUDIT_RECORD_TYPES = ['language', 'library', 'app', 'engine', 'content-item', 'manifest', 'group', 'review-assignment', 'requirements', 'publish', 'user', 'token'] as const
export type AuditRecordType = (typeof AUDIT_RECORD_TYPES)[number]

export interface AuditLogQuery {
  readonly limit: number
  readonly offset: number
  /** A person's user id. */
  readonly actor?: string
  readonly recordType?: string
  /** ISO 8601: entries at or after it. */
  readonly from?: string
  /** ISO 8601: entries before it. */
  readonly to?: string
}
