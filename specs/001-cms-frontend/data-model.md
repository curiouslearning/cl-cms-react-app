# Data Model: CMS Frontend Migration

The TypeScript source of truth is `src/shared/api/types.ts`. This document lists the entities, their validation rules
and their state transitions. Field names follow the server's JSON so the HTTP implementation can map one-to-one. The
DTOs use `null` for "absent" instead of the server's empty strings; the HTTP layer normalizes `""` to `null` where it
is noted below.

## Literals

| Type | Values | Server note |
| ---- | ------ | ----------- |
| `Role` | `admin` · `user` · `contributor` | Unknown values count as `contributor` in the UI (FR-003) |
| `Channel` | `production` · `development` | Used for both content status and manifest-entry channel |
| `ItemKind` | `engine` · `core` · `lang` | `core` is a "book" on the server (`bookSlug`) |
| `Orientation` | `portrait` · `landscape` · `auto` | Unknown values count as `portrait` |
| `ManifestType` | `language` · `other` | |
| `UserType` | `child` · `parent` · `both` | `null` = engine default |
| `TokenPermission` | `upload` · `edit` | |

## Entities

### SessionUser / SessionInfo
- `SessionUser { email, name: string | null, picture: string | null, role: Role }`
- `SessionInfo { configured: boolean, user: SessionUser | null }`. A `null` user means signed out.

### Language
- `Language { code, displayName, displayNameNative, description }`
- `LanguageWithCounts extends Language { gamesInProduction: number, gamesInDevelopment: number }`
- **Rules**: `code` is required, lowercased, matches `^[a-z0-9][a-z0-9-]*$`, is unique, and can't be changed.
  `displayName` is required. `displayNameNative` defaults to `displayName`. A language can be deleted only when
  `gamesInProduction + gamesInDevelopment === 0`.

### Engine
- `Engine { slug, title, urlTemplate, hasCoreLevel: boolean, orientation: Orientation }`

### InventoryItem
- `{ id, kind, engineSlug, engineTitle, engineHasCoreLevel, bookSlug: string | null, bookTitle: string | null,
  langCode: string | null, languageDisplayName: string | null, version: number, status: Channel, size: number,
  hasIcon: boolean, versionNotes: string, createdAt: string }`
- **Tree** (`features/inventory/model/buildTree.ts`): engine → engine runtime items, then cores (a `core` item or any
  `lang` item with a `bookSlug`), then the engine's own `lang` items. Sorting: engines and cores by title, languages by
  `languageDisplayName ?? langCode`. Count label: `"<n> core"` when `engineHasCoreLevel`, otherwise `"<n> lang"`.
- **Transitions**: `development --promote--> production`. `production --demote--> development` cascades:
  - an `engine` takes along every production `core` and `lang` item of that engine;
  - a `core` takes along every production `lang` item with the same engine and `bookSlug`;
  - a `lang` takes nothing along.

### ContentRef
- `{ id, kind, engineSlug, bookSlug: string | null, langCode: string | null, version }`. Used in demote cascade lists.
- **Description**: `"<Engine runtime|Core pack|Language pack> — engine[/book][/lang] (v<n>)"`.

### Slug reservations
- `ReservedEngine { slug, initialized: boolean, engine: Engine | null }`. An engine is initialized after its first
  engine upload.
- `ReservedCore { engineSlug, slug }`. A core can be reserved only for an initialized engine with `hasCoreLevel`.
- **Rules**: both match `^[a-z0-9][a-z0-9-]*$`. They are permanent: never renamed, deleted or reused.

### Uploads
- `EngineUpload { engineSlug, file: File, versionNotes, meta: EngineMeta | null }`, where
  `EngineMeta = { title, urlTemplate, hasCoreLevel, orientation }`. `meta` is `null` when a contributor uploads a new
  version of an initialized engine.
- `CoreUpload { engineSlug, bookSlug, bookTitle, versionNotes, file }`
- `LanguagePackUpload { engineSlug, langCode, bookSlug: string | null, versionNotes, file, icon: File | null }`
- **Rules**:
  - A file is required.
  - For an engine's first upload, a title and URL template are required.
  - A language pack needs a known `langCode`.
  - `bookSlug` is required exactly when the engine has a core level.
  - The result is an `InventoryItem` in `development` with `version = max(existing) + 1`.

### Manifest
- `ManifestEntry { engineSlug, bookSlug: string | null, langCode, channel, pinnedVersion: number | null,
  title: string | null, userType: UserType | null, cacheable: boolean }`
- `ManifestDraft { type, name, langCode: string | null, displayName, displayNameNative, description, enabled,
  entries: ManifestEntry[] }`
- `Manifest extends ManifestDraft { id, updatedAt, updatedBy: string | null }`
- `ManifestSummary { id, type, name, langCode, enabled, devOnly, entryCount, devEntryCount, brokenEntryCount,
  updatedAt, updatedBy }`
- `ResolvedEntry { valid, development, problems: string[], title, packs: ResolvedPack[] }`, index-aligned with
  `entries`
- `ResolvedPack { name, itemId, version, size, status: Channel }`
- **Rules**:
  - `name` is required.
  - A `language` manifest needs a `langCode` (one manifest per language), and all its entries use that `langCode`.
  - The manifest with `type === 'other'` and `name === 'all-development'` is **protected**: it can't be edited or
    deleted.
  - Switching an entry to `development` needs a double confirmation.
  - An entry is **broken** when a required pack is missing or its pinned version isn't stored.
  - An entry is **development** when its channel is development or any resolved pack is in development.

### AllowedUser
- `{ email, role: Role, autoAddManifest: string | null, note: string | null, addedBy: string | null }`
- **Rules**: `email` is required and lowercased. A new user's role defaults to `user`.

### McpToken
- `{ id, ownerEmail, name, permission, last4, createdAt }`. `CreatedToken { token, record: McpToken }`, where the full
  `token` value appears only here.
- **Rules**: `name` is 1–100 characters after trimming. Contributors can only create `upload` tokens. The masked value
  is displayed as `crmcp_…<last4>`.

### DeliveryStatus (`publish.status()`)
- `{ cms: BucketInfo, public: BucketInfo, baseUrl, publicBaseUrl, cdnEnabled, lastPublishAt: string | null,
  daysSincePublish: number | null, rebuild: RebuildState, publish: PublishState }`
- `BucketInfo { backend: string, artifacts: number }`
- `RebuildState { state: 'idle' | 'current' | 'queued' | 'running' | 'failed', running, scheduled, mode, phase,
  currentItem, pendingReasons, requestId, completionId, startedAt, finishedAt, error, lastResult: RebuildSummary | null }`
- `PublishState { state: 'idle' | 'pending' | 'running' | 'succeeded' | 'failed', running, intendedRevision,
  representedRevision, runningRevision, startedAt, finishedAt, failedAt, error, lastResult: PublishSummary | null }`
- **Derived** (`features/publish/model/deliveryModel.ts`), the same as the old `deliveryModel` and
  `publicDeliveryModel`:
  - The CMS state is one of `current`, `queued`, `rebuilding` or `failed`. `running` maps to `rebuilding`, and
    `idle` maps to `current`.
  - The PUBLIC state is `pending` when `representedRevision < intendedRevision` and the state is idle or succeeded.
    Otherwise it is `running`, `succeeded` or `failed`.
  - The overall state is:
    - **current** when the CMS is current, PUBLIC has succeeded and PUBLIC is up to date;
    - otherwise **failed** if either side failed;
    - otherwise **rebuilding** if either side is running;
    - otherwise **queued**.
  - Poll every 10 s when the overall state is current, and every 2 s otherwise.

### StaticChanges (`publish.changes()`)
- `{ since: string | null, changes: null | { uploaded[], promoted[], demoted[], manifests[], languages[] } }`. The row
  shapes are in the contract.
