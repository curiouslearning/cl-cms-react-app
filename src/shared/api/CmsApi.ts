import type {
  ActivationReadiness,
  AllowedUser,
  App,
  AppContent,
  AppInput,
  AppPatch,
  AppSummary,
  AllowedUserPatch,
  AssetType,
  AuditEntry,
  AuditLogQuery,
  CreatedSnapshot,
  LibraryAssetDetail,
  LibraryAssetSummary,
  LibrarySnapshot,
  LibrarySnapshotDetail,
  LibrarySummary,
  MediaDraft,
  AudioVersion,
  RecordedType,
  RecordingWorklist,
  PackageUploadResult,
  Page,
  ContentInput,
  ContentPatch,
  DeleteVersionResult,
  ContentSummary,
  ContentVersion,
  ContentVersionSummary,
  CheckResult,
  CoreUpload,
  CreatedToken,
  Engine,
  EngineUpload,
  Definition,
  Grapheme,
  GraphemeInput,
  ImportResult,
  SchemaProposal,
  ImportSource,
  GraphemePatch,
  InventoryItem,
  Language,
  LanguageInput,
  LanguageQuery,
  LanguageStatus,
  LanguagePackUpload,
  LanguageWithCounts,
  SeedResult,
  StateMachineConfig,
  McpToken,
  NewAllowedUser,
  Orientation,
  Phoneme,
  PhonemeInput,
  PhonemePatch,
  PreparedContentVersion,
  LanguageVersionInput,
  LanguageVersionResult,
  Sentence,
  SentenceInput,
  SentencePatch,
  UiText,
  UiTextAudit,
  UiTextExport,
  UiTextImport,
  UiTextInput,
  UiTextPatch,
  UiTextStrings,
  Syllable,
  SyllableInput,
  SyllablePatch,
  DraftPreviewInfo,
  PreviewInfo,
  ReservedCore,
  ReservedEngine,
  SaveSchemaInput,
  SchemaActivation,
  SchemaVersion,
  SchemaVersionSummary,
  SessionInfo,
  SignInMethod,
  Sound,
  SoundPatch,
  TokenPermission,
  Usage,
  Word,
  WordInput,
  WordPatch,
  LanguageAssets,
  RequirementCheck,
  RequirementImport,
  RequirementList,
  RequirementLogEntry,
  RequirementRule,
  RequirementSaveInput,
  RequirementScope,
  RequirementVersion,
  RequirementVersionSummary,
  LiveRevision,
  Revision,
  RevisionDetail,
  RevisionList,
  RevisionPreview,
  AppState,
  LanguageAppList,
  ActivityEngineDetail,
  ActivityLangDetail,
  ActivityLibrary,
  HomeSummary,
  ItemKind,
  GameManifest,
  GameManifestChange,
  GameManifestEntryChange,
  GameManifestInput,
  GameManifestSummary,
  AssetReview,
  Group,
  GroupChange,
  GroupInput,
  ReviewAssetPage,
  ReviewAssetQuery,
  ReviewInput,
  ReviewState,
  ReviewGame,
  ReviewLanguage,
  AssignableReviewer,
  CreatedReviewAssignment,
  ReviewAnswer,
  ReviewAssignment,
  ReviewAssignmentChange,
  ReviewAssignmentInput,
  ReviewAssignmentItemDetail,
  ReviewAssignmentQuery,
  ReviewAssignmentWithItems,
  VersionProvenance,
} from './types'

/**
 * The data seam between the CMS pages and the server.
 *
 * Pages reach it only through `useApi()`. Implementations: the in-memory mock (`./mock`) and the HTTP client
 * (`./http`). The endpoint for each method is in specs/001-cms-frontend/contracts/cms-api.md.
 *
 * Every implementation MUST reject with `SessionExpiredError` when the session has ended, and with `ApiError`
 * (carrying the server's message) for any other failure.
 */
export interface CmsApi {
  readonly session: SessionApi
  readonly languages: LanguagesApi
  readonly stateMachines: StateMachinesApi
  readonly content: ContentApi
  readonly slugs: SlugsApi
  readonly uploads: UploadsApi
  readonly tokens: TokensApi
  readonly users: UsersApi
  readonly graphemes: GraphemesApi
  readonly phonemes: PhonemesApi
  readonly words: WordsApi
  readonly syllables: SyllablesApi
  readonly sentences: SentencesApi
  /** Git Issue #43: the parent app's UI text, in the language library. */
  readonly uiTexts: UiTextsApi
  readonly library: LibraryApi
  readonly apps: AppsApi
  readonly schemas: SchemasApi
  readonly appContents: AppContentsApi
  /** CLT-129: game asset requirements. */
  readonly requirements: RequirementsApi
  /** Spec 021 (CLT-211): the live revision and the v2 Publish. */
  readonly revisions: RevisionsApi
  /** Spec 024 (CLT-214): a language's app list and its overrides. */
  readonly languageApps: LanguageAppsApi
  /** Git Issue #46 (F6): the activity library, three reads. */
  readonly activityLibrary: ActivityLibraryApi
  /** Git Issue 111 (R-51): the Home page summary, one read. */
  readonly home: HomeApi
  /** Git Issue 123 (R-52, R-53): manifests, their games and pinned versions. */
  readonly gameManifests: GameManifestsApi
  /** Git Issue 65 (R-64): groups and the manifests each gets. */
  readonly groups: GroupsApi
  /** Git Issue 62 (R-65): who reviews which library items by when, and what they answered. */
  readonly reviewAssignments: ReviewAssignmentsApi
  /** Git Issue 171 (R-54): the audit log, admins only. */
  readonly auditLog: AuditLogApi
  /** Git Issue 61 (R-59): what an outside reviewer reads; refused to staff. */
  readonly review: ReviewApi
}

export interface SessionApi {
  getSession(): Promise<SessionInfo>
  signOut(): Promise<void>
  readonly signIn: SignInMethod
}

export interface LanguagesApi {
  /** All languages, or only those in `query.status`; pickers pass `PICKABLE_STATUSES`. */
  list(query?: LanguageQuery): Promise<Language[]>
  listWithCounts(): Promise<LanguageWithCounts[]>
  /** Creates the language as `draft`. */
  create(input: LanguageInput & { readonly code: string }): Promise<void>
  update(code: string, input: LanguageInput): Promise<void>
  /** Moves the language to `status`; the API refuses (409) a move its state machine does not allow. */
  setStatus(code: string, status: LanguageStatus): Promise<Language>
  /** Copies the English words and sentences into a draft language (idempotent); resolves to the created counts. */
  seedFromTemplate(code: string): Promise<SeedResult>
  remove(code: string): Promise<void>
}

/** State machine configs served by the API, read by path (spec 017: labels, pickable states, transitions). */
export interface StateMachinesApi {
  get(path: string): Promise<StateMachineConfig>
}

export interface ContentApi {
  inventory(): Promise<InventoryItem[]>
  /** One version; 404 when there is none. */
  item(itemId: string): Promise<InventoryItem>
  /** Git Issue 58: where a version came from and what its newest Publish was made from; `langCode` narrows it to one language, with its items. */
  provenance(itemId: string, options?: { readonly revision?: number; readonly langCode?: string }): Promise<VersionProvenance>
  engines(): Promise<Engine[]>
  setOrientation(engineSlug: string, orientation: Orientation): Promise<Orientation>
  /** Spec 023: sets "Can be played offline"; resolves to the saved value. */
  setCacheable(engineSlug: string, cacheable: boolean): Promise<boolean>
  /**
   * Spec 023 (CLT-213): deletes one version. Without `force` a version the live revision uses is refused with 409
   * `VERSION_IS_LIVE` (`details.liveRevision`). A version a manifest pins is refused with 409 `VERSION_IS_PINNED`
   * (`details.manifests`: `{ id, name, langCode }[]`), `force` or not (Git Issue 123).
   */
  deleteVersion(itemId: string, options?: { readonly force?: boolean }): Promise<DeleteVersionResult>
  /** Resolves to the saved (trimmed) notes. */
  updateNotes(itemId: string, versionNotes: string): Promise<string>
  /** URL of a language pack's icon. */
  iconUrl(itemId: string): string
  previewInfo(itemId: string): Promise<PreviewInfo>
  /** Git Issue 57: a new preview of a language's game with the library as it is now; without `contentId` the API picks the document. */
  draftPreviewInfo(langCode: string, appKey: string, contentId?: string): Promise<DraftPreviewInfo>
}

export interface SlugsApi {
  engines(): Promise<ReservedEngine[]>
  cores(): Promise<ReservedCore[]>
  reserveEngine(slug: string): Promise<void>
  reserveCore(engineSlug: string, slug: string): Promise<void>
}

export interface UploadsApi {
  /** CLT-129: the answer also says what became of the ZIP's asset-requirements.json. */
  uploadEngine(upload: EngineUpload): Promise<PackageUploadResult>
  uploadCore(upload: CoreUpload): Promise<PackageUploadResult>
  uploadLanguagePack(upload: LanguagePackUpload): Promise<InventoryItem>
}

export interface TokensApi {
  listOwn(): Promise<McpToken[]>
  /** Admin only. */
  listAll(): Promise<McpToken[]>
  create(input: { readonly name: string; readonly permission: TokenPermission }): Promise<CreatedToken>
  removeOwn(id: string): Promise<void>
  /** Admin only. */
  removeAny(id: string): Promise<void>
}

export interface UsersApi {
  list(): Promise<AllowedUser[]>
  add(input: NewAllowedUser): Promise<void>
  update(email: string, patch: AllowedUserPatch): Promise<AllowedUser>
  remove(email: string): Promise<void>
}

/** Reads only, for a signed-in reviewer, in the languages an admin gave them. */
export interface ReviewApi {
  /** The languages the reviewer covers. */
  languages(): Promise<ReviewLanguage[]>
  /** For an asset reviewer. */
  assets(query: ReviewAssetQuery): Promise<ReviewAssetPage>
  /** For a game reviewer. */
  games(language: string): Promise<ReviewGame[]>
}

/**
 * Graphemes and their sounds (spec 007; specs/007-graphemes-words/contracts/graphemes-words-contract.md). Files are
 * read through the synchronous URL builders; `version` (an `updatedAt`, or any counter) is added as `?v=` so a
 * replaced file isn't served from the browser cache.
 */
export interface GraphemesApi {
  /** The language's graphemes, sorted by text. */
  list(languageCode: string): Promise<Grapheme[]>
  /** Rejects with `ApiError` status 404 when the grapheme does not exist. */
  get(id: string): Promise<Grapheme>
  create(input: GraphemeInput): Promise<Grapheme>
  update(id: string, patch: GraphemePatch): Promise<Grapheme>
  /** 409 while a word uses one of its sounds, or a content references it or its sounds (`REFERENCED`, spec 013). */
  remove(id: string): Promise<void>
  uploadImage(id: string, file: File): Promise<Grapheme>
  removeImage(id: string): Promise<void>
  imageUrl(id: string, version?: string): string
  addSound(id: string, phonemeId: string): Promise<Sound>
  updateSound(id: string, soundId: string, patch: SoundPatch): Promise<Sound>
  /** 409 while a word uses the sound, or a content references it or its grapheme (`REFERENCED`, spec 013). */
  removeSound(id: string, soundId: string): Promise<void>
  /** Resolves to the sound, now with its audio (contract: `PUT …/sounds/:soundId/audio` → `Sound`); `note` says what to remember about the recording. */
  uploadSoundAudio(id: string, soundId: string, file: File, note?: string): Promise<Sound>
  removeSoundAudio(id: string, soundId: string): Promise<void>
  soundAudioUrl(id: string, soundId: string, version?: string): string
  /** Live content versions using the grapheme or one of its sounds (spec 013, contract v5 §8.5); 404 unknown grapheme. */
  usages(id: string): Promise<Usage[]>
  /** Live content versions using the sound or its grapheme (what blocks deleting it). */
  soundUsages(id: string, soundId: string): Promise<Usage[]>
}

export interface PhonemesApi {
  /** The language's phonemes, sorted by label. */
  list(languageCode: string): Promise<Phoneme[]>
  create(input: PhonemeInput): Promise<Phoneme>
  update(id: string, patch: PhonemePatch): Promise<Phoneme>
  /** 409 while a sound uses the phoneme. */
  remove(id: string): Promise<void>
}

export interface WordsApi {
  /** The language's words, sorted by text. */
  list(languageCode: string): Promise<Word[]>
  /** Rejects with `ApiError` status 404 when the word does not exist. */
  get(id: string): Promise<Word>
  create(input: WordInput): Promise<Word>
  update(id: string, patch: WordPatch): Promise<Word>
  remove(id: string): Promise<void>
  /** Resolves to the word, now with its audio (contract: `PUT /api/words/:id/audio` → `Word`). */
  uploadAudio(id: string, file: File, note?: string): Promise<Word>
  removeAudio(id: string): Promise<void>
  audioUrl(id: string, version?: string): string
  /** Live content versions using the word (contract v5 §8.5); 404 unknown word. */
  usages(id: string): Promise<Usage[]>
}

/**
 * Syllables (language library, contract §4: `/api/syllables`): text plus optional audio. Reads: any signed-in role;
 * writes: editors. Files are read through the synchronous URL builder, with an optional `?v=` cache version.
 */
export interface SyllablesApi {
  /** The language's syllables, sorted by text. */
  list(languageCode: string): Promise<Syllable[]>
  /** Rejects with `ApiError` status 404 when the syllable does not exist. */
  get(id: string): Promise<Syllable>
  /** 409 when the text is taken in the language. */
  create(input: SyllableInput): Promise<Syllable>
  update(id: string, patch: SyllablePatch): Promise<Syllable>
  /** 409 `REFERENCED` while a live content references it. */
  remove(id: string): Promise<void>
  usages(id: string): Promise<Usage[]>
  /** Resolves to the syllable, now with its audio (`PUT …/audio` → `Syllable`). */
  uploadAudio(id: string, file: File, note?: string): Promise<Syllable>
  removeAudio(id: string): Promise<void>
  audioUrl(id: string, version?: string): string
}

/** Sentences (language library, contract §5: `/api/sentences`): as syllables, plus a gloss. */
export interface SentencesApi {
  list(languageCode: string): Promise<Sentence[]>
  get(id: string): Promise<Sentence>
  create(input: SentenceInput): Promise<Sentence>
  update(id: string, patch: SentencePatch): Promise<Sentence>
  remove(id: string): Promise<void>
  usages(id: string): Promise<Usage[]>
  uploadAudio(id: string, file: File, note?: string): Promise<Sentence>
  removeAudio(id: string): Promise<void>
  audioUrl(id: string, version?: string): string
}

/**
 * The parent app's UI text (Git Issue #43, `/api/ui-texts`). English is the source: its strings come from the app's
 * English file; a translation needs its key in English and keeps the English placeholders. Reads: any signed-in role;
 * writes: editors.
 */
export interface UiTextsApi {
  /** In the source's order (an unknown language has none). */
  list(languageCode: string): Promise<UiText[]>
  /** 409 when the key already has a text in the language; 400 for a translation without its English or placeholders. */
  create(input: UiTextInput): Promise<UiText>
  update(id: string, patch: UiTextPatch): Promise<UiText>
  /** 409 for an English string that still has translations. */
  remove(id: string): Promise<void>
  uploadAudio(id: string, file: File): Promise<UiText>
  removeAudio(id: string): Promise<void>
  audioUrl(id: string, version?: string): string
  /** What importing the English file would do; saves nothing. */
  previewImport(strings: UiTextStrings): Promise<UiTextImport>
  /** Imports the English file in one step; strings it lacks are kept. */
  importStrings(strings: UiTextStrings): Promise<UiTextImport>
  /**
   * Approves a translation as it is (piece 2): it is then up to date with the English. Editors signed in to the CMS
   * only (a token gets 403); 400 for English or when it no longer keeps the English placeholders.
   */
  approve(id: string): Promise<UiText>
  /** Per language (English and retired ones left out): missing, draft, out of date and approved. */
  audit(): Promise<UiTextAudit>
  /** A language's file for the app: approved, up-to-date translations, the English for the rest. 409 before any English. */
  exportFile(languageCode: string): Promise<UiTextExport>
}

/** Git Issue 41: which part of the worklist to read. */
export interface WorklistQuery {
  readonly type?: RecordedType
  /** `'any'`: what some game needs; or the id of a game switched on in the language. */
  readonly neededBy?: 'any' | string
  /** 1 to 200; default 50. */
  readonly limit?: number
  /** At least 0; default 0. */
  readonly offset?: number
}

/** What the library list asks for (contract §2, `GET /api/library/assets`). Unset fields are not sent. */
export interface LibraryQuery {
  readonly language: string
  readonly type: AssetType
  /** Case-insensitive "text contains", at most 100 characters. */
  readonly q?: string
  /** Words only: an exact tag. The language library page does not offer it (research R9). */
  readonly tag?: string
  readonly audio?: 'missing' | 'linked'
  /** Git Issue 83: the items with a picture or recording waiting for review, or those without. */
  readonly mediaDrafts?: 'pending' | 'none'
  /** Git Issue 40: the items in this review state, or (`changed`) those that changed since their review. */
  readonly review?: ReviewState | 'changed'
  /** `'any'`, `'none'` or an app id; 400 for an id that is not an existing app. */
  readonly usedBy?: 'any' | 'none' | string
  /** Default `text`; the page does not offer it (research R9). */
  readonly sort?: 'text' | 'updatedAt'
  /** 1 to 200; default 50. */
  readonly limit?: number
  /** At least 0; default 0. */
  readonly offset?: number
}

/**
 * The language library (spec 016; cl-cms-express-api spec 019, contract §2 and §3): the registry of a language's
 * letters, phonemes, syllables, words and sentences, and snapshots of it. Reads: any signed-in role; creating a
 * snapshot: editors. Writes to the assets themselves go through their own namespaces; the next read reflects them.
 */
export interface LibraryApi {
  /** Counts per type (`counts[type].total` for the tab badges) and the latest snapshot id. Unknown language: zeros. */
  summary(language: string): Promise<LibrarySummary>
  assets(query: LibraryQuery): Promise<Page<LibraryAssetSummary>>
  /** Rejects with `ApiError` status 404 when the id is not a live asset. */
  asset(id: string): Promise<LibraryAssetDetail>
  /** Live content versions using the asset; 404 as `asset`. */
  usages(id: string): Promise<Usage[]>
  /** `unchanged: true` (and the latest snapshot) when the library equals it and nothing was created. 400 unknown language. */
  createSnapshot(languageCode: string): Promise<CreatedSnapshot>
  /** 404 when there is none yet. */
  latestSnapshot(language: string): Promise<LibrarySnapshotDetail>
  /** 404 for an unknown id. */
  snapshot(id: string): Promise<LibrarySnapshotDetail>
  /** Newest first. */
  snapshots(language: string, page?: { readonly limit?: number; readonly offset?: number }): Promise<Page<LibrarySnapshot>>
  /**
   * Git Issue 83, editors signed in with a session: the pending media draft becomes the asset's served file; resolves to
   * the draft, `accepted`. 404 for an unknown draft or a gone asset; 409 when it is not pending or its file is gone.
   */
  acceptMediaDraft(id: string): Promise<MediaDraft>
  /** Git Issue 83: marks the pending media draft discarded; resolves to it. 409 when it is not pending. */
  discardMediaDraft(id: string): Promise<MediaDraft>
  /**
   * Git Issue 39: every recording the asset had, the served one included, by sound then newest first; `[]` for a phoneme.
   * 404 for an unknown asset.
   */
  audioVersions(id: string): Promise<AudioVersion[]>
  /**
   * Git Issue 41: what still needs a recording in a language, and what each game switched on there still needs. 404 for an
   * unknown language, 400 for a `neededBy` that is not such a game.
   */
  worklist(language: string, query?: WorklistQuery): Promise<RecordingWorklist>
  /** Git Issue 40: the review history of the asset and its recordings, newest first, at most the newest 200. 404 for an unknown asset. */
  reviews(id: string): Promise<Page<AssetReview>>
  /** Git Issue 40, editors: adds an entry to the asset's history. 400 without a state or a comment, or a problem without a comment. */
  addReview(id: string, input: ReviewInput): Promise<AssetReview>
  /** Git Issue 40, editors: the same for one recording, by its version id. */
  addRecordingReview(versionId: string, input: ReviewInput): Promise<AssetReview>
}

/** Apps (spec 008; docs/app-management/contract.md §2). Reads: any signed-in role; writes: admins. */
export interface AppsApi {
  /** Sorted by name. */
  list(): Promise<AppSummary[]>
  /** Rejects with `ApiError` status 404 when the app does not exist. */
  get(id: string): Promise<App>
  /**
   * Creates the app with `definition` as revision 1, active (contract v5 §8.2). 400 for an invalid name, URL or a
   * malformed definition; 409 for a name another app has; 422 `SCHEMA_DEFINITION_INVALID` with the problems.
   */
  create(input: AppInput): Promise<App>
  /**
   * Name, URL and engine link only: schema versions are saved with `schemas.save`. Linking (API spec 040): 400
   * `VALIDATION_ERROR` for an unknown engine, 409 `ENGINE_ALREADY_LINKED` (read with `engineLinkedOf`).
   */
  update(id: string, patch: AppPatch): Promise<App>
  /** 409 while the app still has contents. */
  remove(id: string): Promise<void>
}

/**
 * An app's schema versions (spec 013, contract v5 §8.1: `/api/apps/:id/schema…`). Reads: any signed-in role; save,
 * check and import: admins. Refusals carry `ApiError.code` and `details` (read them with `saveFailureOf`).
 */
export interface SchemasApi {
  /** The **active** version; 404 when the app has none yet. */
  active(appId: string): Promise<SchemaVersion>
  /** Newest (highest revision) first. */
  versions(appId: string): Promise<SchemaVersionSummary[]>
  /** 404 for an unknown revision. */
  version(appId: string, revision: number): Promise<SchemaVersion>
  /**
   * Saves a new version, compared with the latest (§3.4); not active unless it is the app's first. Resolves to the
   * latest version unchanged when the definition and its version equal it (the 200 no-op). 409
   * `SCHEMA_REVISION_CONFLICT`, `SCHEMA_VERSION_TAKEN`, `SCHEMA_VERSION_NOT_GREATER`; 422 `SCHEMA_DEFINITION_INVALID`.
   */
  save(appId: string, input: SaveSchemaInput): Promise<SchemaVersion>
  /** Problems, compiled schemas and the version suggestion; never 422 (400 for a malformed definition). */
  check(appId: string, definition: Definition): Promise<CheckResult>
  /** Imports a JSON Schema into a definition (never saves); 422 `IMPORT_FAILED`, `SCHEMA_FETCH_FAILED`. */
  importSchema(appId: string, source: ImportSource): Promise<ImportResult>
  /**
   * Git Issue 119: the schema an engine upload proposed for the app, checked now; `null` when there is none (the API's
   * 404, which an unknown app answers too).
   */
  proposal(appId: string): Promise<SchemaProposal | null>
  /**
   * Git Issue 119: drops the app's proposal of the upload `contentItemId`, the one the admin opened (admins); 404 when
   * there is none, 409 `SCHEMA_PROPOSAL_REPLACED` (read with `proposalReplacedOf`) when a newer upload replaced it,
   * dropping nothing.
   */
  dismissProposal(appId: string, contentItemId: string): Promise<void>
  /**
   * Makes a version the one in use (admins; contract v5 §8.1a): every content switches to its version for it. 409
   * `ACTIVATION_BLOCKED` (read with `activationBlockedOf`) while contents miss one. Already active: nothing recorded.
   */
  activate(appId: string, revision: number): Promise<SchemaVersion>
  /** What blocks activating a version, if anything. */
  readiness(appId: string, revision: number): Promise<ActivationReadiness>
  /** Every activation, newest first. */
  activations(appId: string): Promise<SchemaActivation[]>
}

/** An app's contents (spec 008). Reads: any signed-in role; writes: editors. */
export interface AppContentsApi {
  /** The app's contents without their documents, optionally only those of one language. */
  /** With `proposed`, the proposed documents too (Git Issue 120), in the same order. */
  list(appId: string, langCode?: string, options?: { readonly proposed?: boolean }): Promise<ContentSummary[]>
  /**
   * Rejects with `ApiError` status 404 when the content does not exist. Shows the live version for `schemaRevision`
   * (404 when there is none), else the served version, else the newest live one, else (a content an AI client created)
   * its newest pending draft (contract v5 §8.3). With `draft`, the pending draft for `schemaRevision` (default: the
   * active one), 404 when there is none (Git Issue 120).
   */
  get(appId: string, contentId: string, options?: { readonly schemaRevision?: number; readonly draft?: boolean }): Promise<AppContent>
  /**
   * Creates the content and its first version for `schemaRevision` (default: active). 422 with `ApiError.issues` when
   * `data` doesn't match that version's schema; 409 for a name taken in that language.
   */
  create(appId: string, input: ContentInput): Promise<AppContent>
  /**
   * With `data`, writes a new version for `schemaRevision` (default: active); without it, a rename (no version) or a
   * language change (a new version from the target's live one). Resolves to the written version.
   */
  update(appId: string, contentId: string, patch: ContentPatch): Promise<AppContent>
  remove(appId: string, contentId: string): Promise<void>
  /** Every version of the content, newest first. */
  versions(appId: string, contentId: string): Promise<ContentVersionSummary[]>
  version(appId: string, contentId: string, versionId: string): Promise<ContentVersion>
  /** Copies a version (default: the served one) and validates the copy against `schemaRevision`; stores nothing. */
  prepare(appId: string, contentId: string, input: { readonly schemaRevision: number; readonly fromVersionId?: string }): Promise<PreparedContentVersion>
  /** Re-resolves the live version of `schemaRevision` (default: active) as a new version; 409 `CONTENT_VERSION_MISSING`. */
  resolve(appId: string, contentId: string, input?: { readonly schemaRevision?: number }): Promise<AppContent>
  /**
   * Git Issue 120, signed-in editors only: the pending draft, checked and resolved again (422 `CONTENT_INVALID`, nothing
   * changes), becomes the live version; resolves to the content showing it. 409 `CONFLICT` when it is not a pending draft.
   */
  acceptDraft(appId: string, contentId: string, versionId: string): Promise<AppContent>
  /** Git Issue 120: marks the pending draft discarded; resolves to it. 409 `CONFLICT` when it is not a pending draft. */
  discardDraft(appId: string, contentId: string, versionId: string): Promise<ContentVersionSummary>
  /**
   * Git Issue 55, editors: another language's version of the content, filled from that language's library. Resolves to
   * what was filled and what is missing; when nothing is missing and it is not a dry run, the stored pending draft
   * (`source: generated`) is `content`. 400 for the same or an unknown language; 404 for a proposed document; 409
   * `CONTENT_VERSION_MISSING`; 422 `CONTENT_INVALID`.
   */
  createLanguageVersion(appId: string, contentId: string, input: LanguageVersionInput): Promise<LanguageVersionResult>
}

/**
 * CLT-129: game asset requirements, per engine and per book (cl-cms-express-api `/api/requirements`). Reading and
 * checking are for anyone signed in; saving, activating, dry runs and imports are for admins.
 */
export interface RequirementsApi {
  /** The list in use: the active version, or (an engine only) its built-in draft. 404 when there's none. */
  get(scope: RequirementScope): Promise<RequirementList>
  /** Every version, newest first. */
  versions(scope: RequirementScope): Promise<RequirementVersionSummary[]>
  version(scope: RequirementScope, revision: number): Promise<RequirementVersion>
  /** Saves the next version; a list's first version becomes active. 409 when `baseRevision` is stale. */
  save(scope: RequirementScope, input: RequirementSaveInput): Promise<RequirementVersion>
  activate(scope: RequirementScope, revision: number): Promise<RequirementVersion>
  /** Every save and activation, newest first. */
  log(scope: RequirementScope): Promise<RequirementLogEntry[]>
  /**
   * Checks a language against the lists in use (the activity library's check path, Git Issue #75). `status` is
   * `no-requirements` when neither the game nor the book has one; 404 for an unknown game, book or language.
   */
  check(scope: RequirementScope, language: string): Promise<RequirementCheck>
  /** Checks an unsaved list in place of the scope's own; stores nothing. */
  dryRun(scope: RequirementScope, language: string, rules: readonly RequirementRule[]): Promise<RequirementCheck>
  /** Imports an `asset-requirements.json` file (already parsed). */
  importFile(scope: RequirementScope, file: unknown): Promise<RequirementImport>
  /**
   * CLT-130: a language's asset set, its download estimate and the check of each app it publishes
   * (`GET /api/languages/{code}/assets`). It informs only: nothing in it blocks Publish. 404 for an unknown language.
   */
  languageAssets(language: string): Promise<LanguageAssets>
}

/**
 * Spec 021 (CLT-211): the v2 Publish (cl-cms-express-api spec 032, `/api/revisions`). Reading is for anyone signed in;
 * publishing is for editors, from a signed-in session only (a bearer token gets 403).
 */
export interface RevisionsApi {
  /** The live revision (null before the first publish) and the running publish (null when none runs). */
  live(): Promise<LiveRevision>
  /**
   * Publishes now and answers when done: the new revision. A refusal rejects with `ApiError` carrying the API's
   * `code` and `details` (read them with `readPublishError`); no answer rejects with `NetworkError`.
   */
  publish(): Promise<Revision>
  /** Spec 025: what a publish now would change (anyone signed in); 422 `V2_INVALID_FILE` when the data can't be generated. */
  preview(): Promise<RevisionPreview>
  /** Spec 025: a page of the history, highest number first. */
  list(page: { readonly limit: number; readonly offset: number }): Promise<RevisionList>
  /** Spec 025: one revision with its files; `json: true` adds their stored JSON (admins only, else 403). 404 unknown. */
  get(number: number, options?: { readonly json?: boolean }): Promise<RevisionDetail>
  /**
   * Spec 025: puts an earlier published revision's files back as a new revision (editors, session only). A refusal
   * rejects with `ApiError` (read it with `readRollbackError`); no answer rejects with `NetworkError`.
   */
  rollback(number: number): Promise<Revision>
}

/**
 * Spec 024 (CLT-214): a language's apps and their overrides (the API's CLT-213 routes, `/api/languages/:code/apps`).
 * Reading is for anyone signed in; changing is for editors (403 otherwise). Every change answers the whole list. An
 * unknown language or app is 404 (a removed app can always be set back to `on`).
 */
export interface LanguageAppsApi {
  list(langCode: string): Promise<LanguageAppList>
  setState(langCode: string, appKey: string, state: AppState): Promise<LanguageAppList>
  /** Trimmed by the API; `null` or blank clears it and the default title applies. */
  setTitle(langCode: string, appKey: string, title: string | null): Promise<LanguageAppList>
  /** The full order of the apps that are not removed, each named once (400 otherwise, nothing changes). */
  setOrder(langCode: string, appKeys: readonly string[]): Promise<LanguageAppList>
  /** Deletes the app's override: state, title and order go back to automatic (204). */
  reset(langCode: string, appKey: string): Promise<void>
}

/**
 * Git Issue #46 (F6): the activity library (cl-cms-express-api `/api/activity-library`): every engine, book and language
 * tier as a tree, with per-engine and per-language detail. Reads only, for every signed-in role.
 */
export interface ActivityLibraryApi {
  /** Every engine, by title, with its books (a book player's) or languages (a game's). */
  tree(): Promise<ActivityLibrary>
  /** One engine with every engine and core version, its settings and requirements in force. 404 for an unknown engine. */
  engine(engineSlug: string): Promise<ActivityEngineDetail>
  /**
   * One language tier: its versions, the language's app and the library check. `bookSlug` for a book player's tier,
   * null for a game's. 404 for a tier with no version or an unknown engine.
   */
  language(engineSlug: string, langCode: string, bookSlug: string | null): Promise<ActivityLangDetail>
}

/** Git Issue 111 (R-51): the Home page (cl-cms-express-api `/api/home`). Reads only, for every signed-in role. */
export interface HomeApi {
  /** What needs attention, in one read: counts, attention, publish and one row per language that is not retired. */
  summary(): Promise<HomeSummary>
}

/**
 * Git Issue 123 (R-52, R-53): manifests (cl-cms-express-api `/api/game-manifests`, its Git Issue 121). Reading is for
 * anyone signed in; the writes are for editors (403 otherwise). Every write sends the version the page shows
 * (`expectedVersion`): a stale one is 409 `MANIFEST_CHANGED` (`details.version`). Every write answers the manifest.
 */
export interface GameManifestsApi {
  /** Every manifest, in the API's order: by language, the language manifest first, then by name. */
  list(): Promise<GameManifestSummary[]>
  /** One manifest with its games (each with its asset check) and the games available to add; 404 unknown. */
  get(id: string): Promise<GameManifest>
  /** Adds a game at the end, pinned to the newest ready version of each part; 409 `ENTRY_EXISTS`, 422 `NO_*_PACK`, `PACK_NOT_READY`. */
  addEntry(id: string, appKey: string, expectedVersion: number): Promise<GameManifest>
  /** Removes a game; the positions close up. */
  removeEntry(id: string, appKey: string, expectedVersion: number): Promise<GameManifest>
  /** Moves one part's pin to `itemId`; 422 `UNKNOWN_VERSION`, `PIN_WRONG_SLOT`, `PACK_NOT_READY`. */
  pin(id: string, appKey: string, kind: ItemKind, itemId: string, expectedVersion: number): Promise<GameManifest>
  /** Git Issue 116: creates an empty manifest at version 1; 422 `LANGUAGE_PURPOSE`, 409 `LANGUAGE_RETIRED`, 404 unknown language. */
  create(input: GameManifestInput): Promise<GameManifest>
  /** Git Issue 116: renames and/or describes; a change that changes nothing keeps the version. */
  update(id: string, change: GameManifestChange, expectedVersion: number): Promise<GameManifest>
  /** Git Issue 116: deletes a study, pilot or other manifest; a language manifest is 409 `LANGUAGE_MANIFEST`, one a group
   *  lists 409 `MANIFEST_IN_GROUPS` (`details.groups`, Git Issue 65). */
  remove(id: string, expectedVersion: number): Promise<void>
  /** Git Issue 116: switches a game on or off and/or sets its title. */
  changeEntry(id: string, appKey: string, change: GameManifestEntryChange, expectedVersion: number): Promise<GameManifest>
  /** Git Issue 116: puts the games in this order; every game once, or 400. */
  order(id: string, appKeys: readonly string[], expectedVersion: number): Promise<GameManifest>
  /**
   * Git Issue 122 (R-55): Development to QA, session only, editors; the version stays. 409 `MANIFEST_NOT_IN_DEVELOPMENT`
   * (`details.state`), `CROSS_CHECK_FAILED` (`details.games`: `{ appKey, status, message }`), 422 `NOTHING_TO_PROMOTE`.
   */
  promote(id: string, expectedVersion: number): Promise<GameManifest>
  /** Git Issue 122: QA back to Development, session only, editors; 409 `MANIFEST_NOT_IN_QA` (`details.state`). */
  demote(id: string, expectedVersion: number): Promise<GameManifest>
}

/** Git Issue 65: any staff member reads; editors change. Every change sends the version shown (409 `GROUP_CHANGED`). */
export interface GroupsApi {
  /** Every group: open ones first, then by name. */
  list(): Promise<Group[]>
  /** One group; 404 unknown. */
  get(id: string): Promise<Group>
  /** A new open group with no manifests; 409 `GROUP_CODE_TAKEN`. */
  create(input: GroupInput): Promise<Group>
  /** Renames, describes, closes or reopens; a closed group takes only a reopen (409 `GROUP_CLOSED`). */
  update(id: string, change: GroupChange, expectedVersion: number): Promise<Group>
  /** Gives the manifest for its language, in place of the one the group had; 422 `LANGUAGE_PURPOSE`. */
  give(id: string, manifestId: string, expectedVersion: number): Promise<Group>
  /** Takes the manifest away: the language gets the normal content again. */
  take(id: string, manifestId: string, expectedVersion: number): Promise<Group>
}

/** Git Issue 62: any staff member reads (a contributor without names); editors assign and change, the reviewer answers. */
export interface ReviewAssignmentsApi {
  /** Overdue ones first, then open ones, both by due date; then done and cancelled ones, the newest first. */
  list(query: ReviewAssignmentQuery): Promise<Page<ReviewAssignment>>
  /** Who can be assigned: the active admins and editors. Editors only. */
  reviewers(): Promise<AssignableReviewer[]>
  /** 400 names the field in `details` (read with `invalidFieldOf`). */
  create(input: ReviewAssignmentInput): Promise<CreatedReviewAssignment>
  /** 404 unknown. */
  get(id: string): Promise<ReviewAssignmentWithItems>
  /** Title, due date, reviewer, or cancelling; 409 `CONFLICT` once it is cancelled. */
  update(id: string, change: ReviewAssignmentChange): Promise<ReviewAssignment>
  /** One item as it is now. */
  item(id: string, assetId: string): Promise<ReviewAssignmentItemDetail>
  /**
   * The reviewer's answer to one check; Yes and Problem set the review state of the item or the recording. 403 for anyone
   * else, 409 `REVIEW_CONTENT_CHANGED` when the item or the recording is another one now, `CONFLICT` when cancelled.
   */
  answer(id: string, checkId: string, answer: ReviewAnswer): Promise<ReviewAssignment>
}

export interface AuditLogApi {
  /** A page of entries, newest first; `total` counts every match. Admins only (403). */
  list(query: AuditLogQuery): Promise<Page<AuditEntry>>
}
