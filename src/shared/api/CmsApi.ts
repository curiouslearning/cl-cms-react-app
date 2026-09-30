import type {
  AllowedUser,
  AllowedUserPatch,
  ContentRef,
  CoreUpload,
  CreatedToken,
  DeliveryStatus,
  Engine,
  EngineUpload,
  InventoryItem,
  Language,
  LanguageInput,
  LanguagePackUpload,
  LanguageWithCounts,
  ManifestDetail,
  ManifestDraft,
  ManifestEntry,
  ManifestSummary,
  McpToken,
  NewAllowedUser,
  Orientation,
  PreviewInfo,
  ReservedCore,
  ReservedEngine,
  ResolvedEntry,
  SessionInfo,
  SignInMethod,
  StaticChanges,
  TokenPermission,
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
  readonly content: ContentApi
  readonly slugs: SlugsApi
  readonly uploads: UploadsApi
  readonly manifests: ManifestsApi
  readonly publish: PublishApi
  readonly tokens: TokensApi
  readonly users: UsersApi
}

export interface SessionApi {
  getSession(): Promise<SessionInfo>
  signOut(): Promise<void>
  readonly signIn: SignInMethod
}

export interface LanguagesApi {
  list(): Promise<Language[]>
  listWithCounts(): Promise<LanguageWithCounts[]>
  create(input: LanguageInput & { readonly code: string }): Promise<void>
  update(code: string, input: LanguageInput): Promise<void>
  remove(code: string): Promise<void>
}

export interface ContentApi {
  inventory(): Promise<InventoryItem[]>
  engines(): Promise<Engine[]>
  setOrientation(engineSlug: string, orientation: Orientation): Promise<Orientation>
  /** Resolves to the saved (trimmed) notes. */
  updateNotes(itemId: string, versionNotes: string): Promise<string>
  promote(itemId: string): Promise<void>
  /** Dry run: the dependants that a demotion would also demote. Changes nothing. */
  previewDemote(itemId: string): Promise<ContentRef[]>
  /** Resolves to the dependants that were demoted along with the item. */
  demote(itemId: string): Promise<ContentRef[]>
  /** URL of a language pack's icon. */
  iconUrl(itemId: string): string
  previewInfo(itemId: string): Promise<PreviewInfo>
}

export interface SlugsApi {
  engines(): Promise<ReservedEngine[]>
  cores(): Promise<ReservedCore[]>
  reserveEngine(slug: string): Promise<void>
  reserveCore(engineSlug: string, slug: string): Promise<void>
}

export interface UploadsApi {
  uploadEngine(upload: EngineUpload): Promise<InventoryItem>
  uploadCore(upload: CoreUpload): Promise<InventoryItem>
  uploadLanguagePack(upload: LanguagePackUpload): Promise<InventoryItem>
}

export interface ManifestsApi {
  list(): Promise<ManifestSummary[]>
  /** Rejects with `ApiError` status 404 when the manifest does not exist. */
  get(id: string): Promise<ManifestDetail>
  create(draft: ManifestDraft): Promise<ManifestDetail>
  update(id: string, draft: ManifestDraft): Promise<ManifestDetail>
  remove(id: string): Promise<void>
  validate(entries: readonly ManifestEntry[]): Promise<ResolvedEntry[]>
  /** The static URL devices use for this manifest. */
  publicUrl(id: string): string
}

export interface PublishApi {
  status(): Promise<DeliveryStatus>
  changes(): Promise<StaticChanges>
  /** Starts a fresh full reconciliation of the CMS bucket (runs in the background). */
  rebuild(): Promise<void>
  /** Starts a publish to the PUBLIC bucket (runs in the background). */
  publish(): Promise<void>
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
