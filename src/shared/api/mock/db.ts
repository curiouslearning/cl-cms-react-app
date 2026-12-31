import type {
  AssetProvenance,
  AllowedUser,
  AppState,
  AssetReview,
  AuditEntry,
  LibrarySnapshotDetail,
  ContentVersionSource,
  Definition,
  DraftStatus,
  Engine,
  GameManifestPurpose,
  GameManifestState,
  GroupStatus,
  InventoryItem,
  ItemKind,
  JsonObject,
  Language,
  LanguageDirection,
  LanguageScript,
  LanguageStatus,
  LanguageWithCounts,
  McpToken,
  PinningManifest,
  Problem,
  RevisionListItem,
  ReviewAssignmentItem,
  ReviewCheck,
  ReviewChecklist,
  RevisionPreview,
  RevisionWarning,
  RunningRevision,
  SchemaActivation,
  SchemaProposal,
  SchemaSource,
  SessionUser,
  VersionSuggestion,
} from '../types'
import { allowedTransitionsOf } from './languageStatus'
import type { StoredReference } from './schema/references'

/** A reserved core slug; `title` is set by its first core upload. */
export interface CoreRecord {
  readonly engineSlug: string
  readonly slug: string
  title: string | null
}

/**
 * The old development/production channel. The mock still keeps it per item for its live-revision rules; the client no
 * longer sees it (spec 044).
 */
export type Channel = 'production' | 'development'

export interface ItemRecord {
  readonly id: string
  readonly kind: ItemKind
  readonly engineSlug: string
  readonly bookSlug: string | null
  readonly langCode: string | null
  readonly version: number
  status: Channel
  readonly size: number
  readonly hasIcon: boolean
  versionNotes: string
  readonly createdAt: string
  readonly uploadedBy: string | null
  /** Git Issue 58: the uploader's role and the ZIP's checksum; absent on the seed's versions, uploaded before they were kept. */
  readonly uploadedRole?: string
  readonly sha256?: string
}

/** Git Issue 58: what a published language was made from. */
export interface MockProvenance {
  readonly langCode: string
  readonly snapshotId: string
  readonly assets: readonly AssetProvenance[]
}

/** What the mock stores of a language; `allowedTransitions` and `counts` are derived on every read. */
export interface LanguageRecord {
  readonly code: string
  displayName: string
  displayNameNative: string
  description: string
  status: LanguageStatus
  script: LanguageScript
  direction: LanguageDirection
  readonly createdAt: string
}

/** An uploaded file, kept as a `data:` URL so the mock can show and play it. */
export interface StoredFile {
  readonly dataUrl: string
  readonly type: string
}

/**
 * Git Issue 83: a picture or recording a token sent, kept apart from the asset's own file until an editor accepts it.
 * Only `status` and the review change.
 */
export interface MediaDraftRecord {
  readonly id: string
  readonly assetId: string
  readonly assetType: 'grapheme' | 'word' | 'syllable' | 'sentence'
  readonly field: 'image' | 'audio'
  readonly soundId: string | null
  readonly file: StoredFile
  readonly bytes: number
  status: 'pending' | 'superseded' | 'discarded' | 'accepted'
  readonly createdAt: string
  readonly createdBy: string
  reviewedBy: string | null
  reviewedAt: string | null
  /** Git Issue 39: what the sender wrote about a recording. */
  readonly note: string | null
}

/** Git Issue 39: a recording that was served; rows are only added. The served one holds the asset's own `StoredFile`. */
export interface AudioVersionRecord {
  readonly id: string
  readonly assetId: string
  readonly assetType: 'grapheme' | 'word' | 'syllable' | 'sentence'
  readonly soundId: string | null
  /** Its recordings keep a language from being deleted, after the item itself is. */
  readonly languageCode: string
  readonly version: number
  readonly file: StoredFile
  readonly note: string | null
  readonly uploadedAt: string | null
  readonly uploadedBy: string | null
}

/** Git Issue 40: one entry of a review history; rows are only added, oldest first. */
export interface ReviewRecord extends AssetReview {
  /** The item's content when it was reviewed; `null` for a seeded entry whose item never counts as changed. */
  readonly content: string | null
}

export interface GraphemeRecord {
  readonly id: string
  readonly languageCode: string
  text: string
  notes: string
  image: StoredFile | null
  readonly createdAt: string
  updatedAt: string
}

export interface PhonemeRecord {
  readonly id: string
  readonly languageCode: string
  label: string
  ipa: string | null
  readonly createdAt: string
  updatedAt: string
}

export interface SoundRecord {
  readonly id: string
  readonly graphemeId: string
  phonemeId: string
  audio: StoredFile | null
  sortOrder: number
  readonly createdAt: string
  updatedAt: string
}

export interface WordRecord {
  readonly id: string
  readonly languageCode: string
  text: string
  audio: StoredFile | null
  gloss: string | null
  tags: string[]
  /** Sound ids, in order. */
  segments: string[]
  readonly createdAt: string
  updatedAt: string
}

/** A syllable of the language library (contract §4). */
export interface SyllableRecord {
  readonly id: string
  readonly languageCode: string
  text: string
  audio: StoredFile | null
  readonly createdAt: string
  updatedAt: string
}

/** A sentence of the language library (contract §5). */
export interface SentenceRecord {
  readonly id: string
  readonly languageCode: string
  text: string
  gloss: string | null
  audio: StoredFile | null
  readonly createdAt: string
  updatedAt: string
}

/** A UI text of the parent app (Git Issue #43). */
export interface UiTextRecord {
  readonly id: string
  readonly languageCode: string
  readonly uiKey: string
  text: string
  /** English: the file's order; `null` for a translation. */
  position: number | null
  /** A translation: the English it was made from. */
  sourceText: string | null
  /** A translation: when and by whom (an email) it was approved; `null` for a draft and for English (piece 2). */
  approvedAt: string | null
  approvedBy: string | null
  audio: StoredFile | null
  readonly createdAt: string
  updatedAt: string
}

/** An app (spec 008). */
export interface AppRecord {
  readonly id: string
  name: string
  url: string
  schema: JsonObject
  schemaVersion: string
  readonly createdAt: string
  updatedAt: string
  readonly createdBy: string | null
  /** The active schema revision (spec 013, contract v5); `null` while the app has no version (`needs-import`). */
  activeRevision: number | null
  /** Why the app needs an import (`schemaProblems`); empty once it has a version. */
  legacyProblems: Problem[]
  /** API spec 040: the engine whose schema the app holds; absent or `null` when not linked (the seeds are unlinked). */
  engineSlug?: string | null
}

/** One immutable schema version of an app (spec 013, contract v5 §8.1); counts and flags are computed on read. */
export interface SchemaVersionRecord {
  readonly id: string
  readonly appId: string
  readonly revision: number
  readonly schemaVersion: string
  readonly source: SchemaSource
  readonly sourceUrl: string | null
  readonly createdAt: string
  readonly createdBy: string
  readonly definition: Definition
  readonly compiled: JsonObject
  readonly publicSchema: JsonObject
  readonly warnings: readonly Problem[]
  readonly versionSuggestion: VersionSuggestion
}

/** One activation of a schema version (spec 013, contract v5 §8.1a). */
export type SchemaActivationRecord = SchemaActivation

/** Git Issue 119: one app's proposal as the API stores it: the import's definition and warnings, and the upload. */
export type SchemaProposalRecord = Pick<SchemaProposal, 'appId' | 'contentItemId' | 'engineSlug' | 'uploadedBy' | 'createdAt' | 'definition' | 'warnings'>

/** One of an app's contents (spec 008). */
export interface AppContentRecord {
  readonly id: string
  readonly appId: string
  name: string
  langCode: string
  schemaVersion: string
  /** The mirror (contract v5 §8.3.4): the served version's document, else the newest live one's, else the stored one. */
  data: unknown
  readonly createdAt: string
  updatedAt: string
  readonly createdBy: string | null
  updatedBy: string | null
  /** The previous release edited it after this release did (contract §8.3.4); only the seed sets it (A6). */
  previousReleaseEdit: boolean
}

/** One immutable version of a content (spec 013, contract v5 §8.3): its document for one schema revision. */
export interface ContentVersionRecord {
  readonly id: string
  readonly contentId: string
  readonly schemaRevision: number
  readonly source: ContentVersionSource
  readonly basedOnVersionId: string | null
  readonly createdAt: string
  readonly createdBy: string
  readonly data: JsonObject
  /** The resolved document; `null` when it has no references (or they could not be resolved, an adopted version). */
  readonly resolved: unknown
  readonly resolvedAt: string | null
  readonly references: readonly StoredReference[]
}

/**
 * A draft an AI client wrote (Git Issue 120), kept apart from the versions as the API keeps it in its own table: never
 * live or served; accept and discard change its status. With `name` and `langCode` it is a proposed document's (no
 * content record yet). The mock has no bearer caller, so only the seed and tests make drafts.
 */
export interface ContentDraftRecord extends ContentVersionRecord {
  status: DraftStatus
  reviewedBy?: string
  reviewedAt?: string
  /** A proposed document's app, name and language (its versions' app is its content's otherwise). */
  readonly appId?: string
  readonly name?: string
  readonly langCode?: string
}

/** A refusal the next publish answers with (spec 021, `MockControls.failNextRevision`). */
export interface MockRevisionFailure {
  readonly status: number
  readonly code: string
  readonly message: string
  /** Sent as the error's `details`, with the failed revision's number added as `revision`. */
  readonly details?: Readonly<Record<string, unknown>>
}

/** One app a published revision made live (spec 025): what the mock's preview compares. */
export interface MockRevisionApp {
  readonly langCode: string
  readonly appId: string
  readonly title: string
  /** The content items of its packs, engine first (Git Issue 61: what a game reviewer is shown). */
  readonly itemIds: readonly string[]
}

/** The v2 publish state (spec 021): every attempt, oldest first; the running publish; an injected refusal. */
export interface RevisionsRecord {
  list: RevisionListItem[]
  /** Spec 025: each published revision's apps, by revision number. */
  files: Record<string, readonly MockRevisionApp[]>
  /**
   * Spec 025 (T021): the content items each published revision used, by revision number, so a rollback makes the
   * target's versions live again (the API checks a version against the live revision's files).
   */
  itemIds: Record<string, readonly string[]>
  /** Git Issue 58: what each published revision was made from, by number; the seed's revisions are from before it. */
  provenance: Record<string, readonly MockProvenance[]>
  /** Spec 025: answered by `preview()` instead of the computed preview, while set. */
  preview: RevisionPreview | null
  /** Spec 025: the next `preview()` or `list()` read fails with this message (500). */
  readFailures: { preview: string | null; list: string | null }
  running: RunningRevision | null
  nextFailure: MockRevisionFailure | null
  /** The next `live()` read fails with this message (500), for the page's load failure. */
  nextReadFailure: string | null
  /** Stored on the next published revision, as the API stores a failed CDN purge. */
  nextWarnings: RevisionWarning[]
  /** Spec 023: the content items the live revision uses (deleting one needs `force`). */
  liveItemIds: string[]
}

/** Spec 024: one app's override in one language, as the API's `language_app_overrides` row. */
export interface LanguageAppOverrideRecord {
  readonly langCode: string
  readonly appKey: string
  readonly state: AppState
  readonly title: string | null
  readonly sortOrder: number | null
  readonly updatedBy: string
  readonly updatedAt: string
}

/** Git Issue 123: one game of a manifest, each part pinned to a version id (null: nothing pinned). */
export interface GameManifestEntryRecord {
  readonly appKey: string
  readonly engine: string
  readonly book: string | null
  /** Null: the default title. */
  title: string | null
  enabled: boolean
  pins: { engine: string | null; core: string | null; lang: string | null }
}

/** Git Issue 123: a manifest (the API's `game_manifests` with its games, in position order). */
export interface GameManifestRecord {
  readonly id: string
  readonly purpose: GameManifestPurpose
  /** Git Issue 122: changed only by promote, move back and Publish. */
  state: GameManifestState
  readonly langCode: string
  name: string
  description: string
  version: number
  entries: GameManifestEntryRecord[]
  readonly createdAt: string
  readonly createdBy: string
  updatedAt: string
  updatedBy: string
}

/** Git Issue 65: a group; its manifests by id, their languages being the manifests' own. */
export interface GroupRecord {
  readonly id: string
  readonly code: string
  name: string
  description: string
  status: GroupStatus
  version: number
  manifests: { readonly manifestId: string; readonly givenAt: string; readonly givenBy: string }[]
  readonly createdAt: string
  readonly createdBy: string
  updatedAt: string
  updatedBy: string
}

/** Git Issue 62: a review assignment; its checks in the order of its items, a text before its recordings. */
export interface ReviewAssignmentRecord {
  readonly id: string
  readonly language: string
  title: string
  readonly checklist: ReviewChecklist
  reviewerId: string
  dueOn: string
  cancelled: boolean
  readonly createdAt: string
  readonly createdBy: string
  /** `text`: the item's when it was assigned, shown once it is deleted (the API reads a deleted item's last one). */
  readonly checks: (Pick<ReviewAssignmentItem, 'assetId' | 'type' | 'text'> & { -readonly [K in keyof ReviewCheck]: ReviewCheck[K] })[]
}

/** Which sign-in the mock "server" reports (spec 010): the role picker, or Google through a fake. */
export type MockProvider = 'mock' | 'firebase'

export interface MockDb {
  session: { configured: boolean; provider: MockProvider; user: SessionUser | null }
  languages: LanguageRecord[]
  engineSlugs: string[]
  engines: Engine[]
  cores: CoreRecord[]
  items: ItemRecord[]
  /** The allowlist: active users only (sign-in reads it). */
  users: AllowedUser[]
  /** The API's `REVIEWERS_ENABLED` (Git Issues 61 and 62). On here, so the levels and the review assignments can be seen; the server's default is off. */
  reviewersEnabled: boolean
  /**
   * Deactivated users (spec 047): kept so adding the email again brings back the same id, and listed with their
   * status and when they were deactivated (Git Issue 117).
   */
  removedUsers: AllowedUser[]
  tokens: McpToken[]
  graphemes: GraphemeRecord[]
  phonemes: PhonemeRecord[]
  sounds: SoundRecord[]
  words: WordRecord[]
  syllables: SyllableRecord[]
  sentences: SentenceRecord[]
  /** Git Issue #43: the parent app's UI text. */
  uiTexts: UiTextRecord[]
  /** Library keys by `<type>:<id>`, given on first sight and never changed after (contract §1: a key is stable). */
  assetKeys: Record<string, string>
  /** Library snapshots, oldest first. */
  snapshots: LibrarySnapshotDetail[]
  apps: AppRecord[]
  schemaVersions: SchemaVersionRecord[]
  schemaActivations: SchemaActivationRecord[]
  /** Git Issue 119: at most one per app; the mock opens no ZIP, so only the seed makes one. */
  schemaProposals: SchemaProposalRecord[]
  appContents: AppContentRecord[]
  contentVersions: ContentVersionRecord[]
  /** Git Issue 120: the drafts, apart from the versions. */
  contentDrafts: ContentDraftRecord[]
  /** Git Issue 83: an AI client's pictures and recordings, apart from the files the assets serve. */
  mediaDrafts: MediaDraftRecord[]
  /** Git Issue 39: every recording that was served, oldest first. */
  audioVersions: AudioVersionRecord[]
  /** Git Issue 40. */
  reviews: ReviewRecord[]
  /** Spec 021: the v2 publish's revisions. */
  revisions: RevisionsRecord
  /** Spec 024: the language-app overrides (a row only while it differs from the default: state on, no title, no order). */
  languageAppOverrides: LanguageAppOverrideRecord[]
  /** Git Issue 123: manifests; each language's language manifest is made on the first manifests read. */
  gameManifests: GameManifestRecord[]
  /**
   * Git Issue 122: the states the API's start-up change-over gives the language manifests it makes (a language not
   * named is Production); `null` once it has run, after which a language manifest made later starts in Development.
   */
  manifestChangeOver: Readonly<Record<string, GameManifestState>> | null
  /** Git Issue 65: groups; two samples, one closed. */
  groups: GroupRecord[]
  /** Git Issue 62: review assignments, the oldest first. */
  reviewAssignments: ReviewAssignmentRecord[]
  /** Git Issue 171: the audit log's sample entries. */
  auditEntries: AuditEntry[]
  nextId: number
}

/** A fresh, independent copy of `seed`, so tests and sessions never share state. */
export function createDb(seed: MockDb): MockDb {
  return structuredClone(seed)
}

export function newId(db: MockDb, prefix: string): string {
  db.nextId += 1
  return `${prefix}-${db.nextId}`
}

/**
 * A new UUID-shaped id, as the API creates for graphemes, phonemes, sounds, words, apps and contents (spec 013): the
 * compiled schemas check reference ids against the UUID pattern. Deterministic (`9…` + the counter) for tests.
 */
export function newUuid(db: MockDb): string {
  db.nextId += 1
  return `90000000-0000-4000-8000-${String(db.nextId).padStart(12, '0')}`
}

export function findEngine(db: MockDb, slug: string): Engine | undefined {
  return db.engines.find((e) => e.slug === slug)
}

export function findCore(db: MockDb, engineSlug: string, slug: string): CoreRecord | undefined {
  return db.cores.find((c) => c.engineSlug === engineSlug && c.slug === slug)
}

/**
 * Git Issue 122: the state of a language's language manifest, also before the manifest routes first make it (the
 * change-over's state then, or Development for one made after it).
 */
export function languageManifestState(db: MockDb, langCode: string): GameManifestState {
  const manifest = db.gameManifests.find((m) => m.purpose === 'language' && m.langCode === langCode)
  if (manifest) return manifest.state
  return db.manifestChangeOver === null ? 'development' : (db.manifestChangeOver[langCode] ?? 'production')
}

export function findLanguage(db: MockDb, code: string): LanguageRecord | undefined {
  return db.languages.find((l) => l.code === code)
}

/** Items of one pack lineage (same kind, engine, core and language), newest version first. */
export function lineage(db: MockDb, ref: Pick<ItemRecord, 'kind' | 'engineSlug' | 'bookSlug' | 'langCode'>): ItemRecord[] {
  return db.items
    .filter(
      (i) =>
        i.kind === ref.kind &&
        i.engineSlug === ref.engineSlug &&
        i.bookSlug === ref.bookSlug &&
        i.langCode === ref.langCode,
    )
    .sort((a, b) => b.version - a.version)
}

export function toInventoryItem(db: MockDb, item: ItemRecord): InventoryItem {
  const engine = findEngine(db, item.engineSlug)
  const core = item.bookSlug ? findCore(db, item.engineSlug, item.bookSlug) : undefined
  const language = item.langCode ? findLanguage(db, item.langCode) : undefined
  return {
    id: item.id,
    kind: item.kind,
    engineSlug: item.engineSlug,
    engineTitle: engine?.title ?? item.engineSlug,
    engineHasCoreLevel: engine?.hasCoreLevel ?? false,
    bookSlug: item.bookSlug,
    bookTitle: item.bookSlug ? (core?.title ?? item.bookSlug) : null,
    langCode: item.langCode,
    languageDisplayName: item.langCode ? (language?.displayName ?? item.langCode) : null,
    version: item.version,
    size: item.size,
    hasIcon: item.hasIcon,
    versionNotes: item.versionNotes,
    createdAt: item.createdAt,
    pinnedBy: manifestsPinning(db, item.id),
  }
}

/** The manifest list's order, the API's (`byListOrder`): by language, its language manifest first, then by name. */
export function byManifestListOrder(a: GameManifestRecord, b: GameManifestRecord): number {
  if (a.langCode !== b.langCode) return a.langCode < b.langCode ? -1 : 1
  if (a.purpose !== b.purpose && (a.purpose === 'language' || b.purpose === 'language')) return a.purpose === 'language' ? -1 : 1
  return a.name.localeCompare(b.name, 'en')
}

/**
 * The manifests already made that pin `itemId`, in the list's order: what blocks deleting it (409 `VERSION_IS_PINNED`,
 * Git Issue 123) and, Git Issue 148, its `pinnedBy`.
 */
export function manifestsPinning(db: MockDb, itemId: string): PinningManifest[] {
  return db.gameManifests
    .filter((m) => m.entries.some((e) => e.pins.engine === itemId || e.pins.core === itemId || e.pins.lang === itemId))
    .sort(byManifestListOrder)
    .map((m) => ({ id: m.id, name: m.name, langCode: m.langCode }))
}

/** The groups that list a manifest, open and closed: what blocks deleting it (Git Issue 65). */
export function groupsListing(db: MockDb, manifestId: string): Pick<GroupRecord, 'id' | 'code' | 'name'>[] {
  return db.groups.filter((g) => g.manifests.some((m) => m.manifestId === manifestId)).map(({ id, code, name }) => ({ id, code, name }))
}

/** A language's distinct games (or games and books) with a language pack: in one channel, or in any. */
export function countGames(db: MockDb, code: string, status?: Channel): number {
  return new Set(
    db.items
      .filter((i) => i.kind === 'lang' && i.langCode === code && (status === undefined || i.status === status))
      .map((i) => `${i.engineSlug}|${i.bookSlug ?? ''}`),
  ).size
}

/** The language as the API returns it: derived transitions and live library counts, plus the number of games. */
export function withCounts(db: MockDb, language: LanguageRecord): LanguageWithCounts {
  return { ...toLanguage(db, language), games: countGames(db, language.code) }
}

/** The `Language` resource: the record plus `allowedTransitions` and `counts` from the mock's own library data. */
export function toLanguage(db: MockDb, language: LanguageRecord): Language {
  const inLanguage = (rows: readonly { readonly languageCode: string }[]) => rows.filter((r) => r.languageCode === language.code).length
  return {
    code: language.code,
    displayName: language.displayName,
    displayNameNative: language.displayNameNative,
    description: language.description,
    status: language.status,
    allowedTransitions: allowedTransitionsOf(language.status),
    script: language.script,
    direction: language.direction,
    counts: {
      graphemes: inLanguage(db.graphemes),
      phonemes: inLanguage(db.phonemes),
      words: inLanguage(db.words),
      sentences: inLanguage(db.sentences),
    },
  }
}

/** When a token made at `createdAt` stops working: 90 days later, as the API's spec 070 sets it. */
export function tokenExpiry(createdAt: string): string {
  return new Date(Date.parse(createdAt) + 90 * 24 * 60 * 60 * 1000).toISOString()
}
