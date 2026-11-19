# Contract: `CmsApi` (data seam between the UI and the server)

> **Superseded for the server side (2026-10-02, decision D1).** Both projects now follow the API's REST contract,
> `cl-cms-express-api/docs/openapi.yaml` (v0.2.0). The HTTP client implements it as mapped in
> [003 contracts/http-mapping.md](../../003-http-client/contracts/http-mapping.md). The endpoint table below
> describes the POC's paths and is kept for history only. The `CmsApi` interface itself, the error kinds and the
> role gates still apply.

**Audience**: the agent implementing the real HTTP client. **Code**: `src/shared/api/CmsApi.ts` (interface) and
`src/shared/api/types.ts` (DTOs). The code wins if this document and the code disagree.

## How to plug in the real implementation

1. Implement `createHttpApi(options: { baseUrl: string }): CmsApi` in `src/shared/api/http/createHttpApi.ts`. It
   currently throws `NotImplementedError` for every method.
2. Run with `VITE_API_MODE=http` (and optionally `VITE_API_BASE_URL`, which defaults to `''`, meaning same origin).
   `src/shared/api/createApi.ts` already routes `http` to your factory.
3. Nothing else changes. Pages only use `useApi()`.

## Rules every implementation MUST follow

- **Credentials**: send the session cookie, `fetch(url, { credentials: 'same-origin' })` (or `'include'` when
  `baseUrl` is on another origin).
- **Errors**:
  - A non-2xx response throws `new ApiError(message, status)`. Read the message from the JSON body's `error` field
    (route handlers) **or** its `message` field (the global Express handler). If neither exists, use
    `HTTP <status>`.
  - A **401** throws `new SessionExpiredError()` instead. `ApiProvider` catches this centrally and returns the user to
    sign-in with the notice. Don't handle it anywhere else.
  - When `fetch` itself rejects (no connection, DNS, CORS, a timeout), throw `new NetworkError()` with the original as
    `cause`. At start-up this shows "Can't reach the CMS server" instead of sign-in, so the session check must answer
    **200 with no user** when nobody is signed in. Added by spec 002; see
    [002 contracts/errors.md](../../002-resilience/contracts/errors.md).
- **Parsing**: treat response JSON as `unknown` and narrow it. `any` and unchecked `as` casts are not allowed
  (Constitution I).
- **Normalization**: turn the server's `""` into `null` for `bookSlug`, `langCode`, `note` and `autoAddManifest`.
  Treat unknown `role` values as `contributor`, unknown `orientation` values as `portrait`, and a `channel` or status
  that isn't `development` as `production`.
- **Envelopes**: unwrap them. For example, `GET /api/inventory → { items }` returns `items`.

## Interface and endpoint mapping

| `CmsApi` method | HTTP | Notes |
| --------------- | ---- | ----- |
| `session.getSession(): SessionInfo` | `GET /api/me` → `{ authenticated, configured, user }` | `user = authenticated ? user : null` |
| `session.signOut(): void` | `POST /admin/auth/logout` | |
| `session.signIn: SignInMethod` | — | `{ kind: 'redirect', url: baseUrl + '/admin/auth/login' }` |
| `languages.list(): Language[]` | `GET /api/languages` → `{ languages }` | |
| `languages.listWithCounts(): LanguageWithCounts[]` | `GET /api/admin/languages` → `{ languages }` | |
| `languages.create(input: LanguageInput & { code })` | `POST /api/admin/languages` | |
| `languages.update(code, input: LanguageInput)` | `PUT /api/admin/languages/:code` | |
| `languages.remove(code)` | `DELETE /api/admin/languages/:code` | |
| `content.inventory(): InventoryItem[]` | `GET /api/inventory` → `{ items }` | |
| `content.engines(): Engine[]` | `GET /api/engines` → `{ engines }` | |
| `content.setOrientation(slug, o): Orientation` | `POST /api/engines/:slug/orientation` `{ orientation }` → `{ orientation }` | |
| `content.updateNotes(id, notes): string` | `PATCH /api/content/:id/notes` `{ versionNotes }` → `{ item }` | Return `item.versionNotes` |
| `content.promote(id): void` | `POST /api/content/:id/promote` | |
| `content.previewDemote(id): ContentRef[]` | `POST /api/content/:id/demote?dryRun=1` → `{ cascaded }` | Map `ContentItem` to `ContentRef` |
| `content.demote(id): ContentRef[]` | `POST /api/content/:id/demote` → `{ cascaded }` | |
| `content.iconUrl(id): string` | — | `baseUrl + '/api/content/icon/' + id` (synchronous) |
| `content.previewInfo(id): PreviewInfo` | `GET /api/preview/:id/info` | `entryUrl = baseUrl + '/api/preview/' + id + '/' + entryQuery`. Pre-flight `GET entryUrl`; on a non-2xx response throw `ApiError('Preview entry failed (HTTP n): <text>')` |
| `slugs.engines(): ReservedEngine[]` | `GET /api/content-slugs/engines` → `{ engines }` | Map the nested `engine` row to `Engine` or `null` |
| `slugs.cores(): ReservedCore[]` | `GET /api/content-slugs/cores` → `{ cores }` | |
| `slugs.reserveEngine(slug)` | `POST /api/content-slugs/engines` `{ slug, confirmed: true }` | The UI has already confirmed |
| `slugs.reserveCore(engineSlug, slug)` | `POST /api/content-slugs/cores` `{ engineSlug, slug, confirmed: true }` | |
| `uploads.uploadEngine(u: EngineUpload): InventoryItem` | `POST /api/content/core`, multipart: `file`, `engineSlug`, `versionNotes`, and when `u.meta` is set, `title`, `urlTemplate`, `hasCoreLevel` (`'true'`/`'false'`) and `orientation` | Return `item` as an `InventoryItem`, or reload inventory |
| `uploads.uploadCore(u: CoreUpload): InventoryItem` | `POST /api/content/book`, multipart: `file`, `engineSlug`, `bookSlug`, `bookTitle`, `versionNotes` | |
| `uploads.uploadLanguagePack(u): InventoryItem` | `POST /api/content/lang`, multipart: `file`, `icon?`, `engineSlug`, `langCode`, `bookSlug` (`''` when `null`), `versionNotes` | |
| `manifests.list(): ManifestSummary[]` | `GET /api/admin/manifests` → `{ manifests }` | |
| `manifests.get(id): ManifestDetail` | `GET /api/admin/manifests/:id` → `{ manifest, resolved }` | Throw `ApiError(…, 404)` when it doesn't exist; the page shows "not found" |
| `manifests.create(d: ManifestDraft): ManifestDetail` | `POST /api/admin/manifests` → `{ manifest }` | The server sends no `resolved`, so call `validate(manifest.entries)` |
| `manifests.update(id, d): ManifestDetail` | `PUT /api/admin/manifests/:id` → `{ manifest, resolved }` | Send `langCode: ''` when `null` |
| `manifests.remove(id)` | `DELETE /api/admin/manifests/:id` | |
| `manifests.validate(entries): ResolvedEntry[]` | `POST /api/admin/manifests/validate` `{ entries }` → `{ resolved }` | Drop `resolved[i].entry` |
| `manifests.publicUrl(id): string` | — | `baseUrl + '/api/manifests/' + id` |
| `publish.status(): DeliveryStatus` | `GET /api/admin/static/status` | Keep `rebuild` and `publish` as they are; there is no `delivery` object |
| `publish.changes(): StaticChanges` | `GET /api/admin/static/changes` → `{ since, changes }` | |
| `publish.rebuild(): void` | `POST /api/admin/static/rebuild` `{ scope: 'full', fresh: true }` | 202 |
| `publish.publish(): void` | `POST /api/admin/static/publish` | 202 |
| `tokens.listOwn(): McpToken[]` | `GET /api/mcp-tokens` → `{ tokens }` | |
| `tokens.listAll(): McpToken[]` | `GET /api/admin/mcp-tokens` → `{ tokens }` | Admin only |
| `tokens.create(input): CreatedToken` | `POST /api/mcp-tokens` `{ name, permission }` → `{ token, record }` | |
| `tokens.removeOwn(id)` | `DELETE /api/mcp-tokens/:id` | |
| `tokens.removeAny(id)` | `DELETE /api/admin/mcp-tokens/:id` | |
| `users.list(): AllowedUser[]` | `GET /api/allowlist` → `{ allowlist }` | |
| `users.add(input: NewAllowedUser)` | `POST /api/allowlist` `{ email, note, role }` | |
| `users.update(email, patch): AllowedUser` | `PATCH /api/allowlist/:email` → `{ user }` | Send `autoAddManifest: ''` to clear it |
| `users.remove(email)` | `DELETE /api/allowlist/:email` | |

> **Superseded by [spec 019](../../019-lang-pack-icon-required/spec.md) (2026-11-19, CLT-238)**: `icon` is required for `uploads.uploadLanguagePack` (`LanguagePackUpload.icon: File`); `icon?` above is kept for history.

All methods except `content.iconUrl`, `manifests.publicUrl` and `session.signIn` return a `Promise`.

## Role gates (the server is the authority; the UI hides what the role can't use)

- **Editor (admin or user)**:
  - languages: create, update, remove;
  - content: set orientation, update notes, promote, demote;
  - manifests: create, update, remove;
  - publish: rebuild, publish.
- **Admin**: `users.*`, `tokens.listAll` and `tokens.removeAny`.
- **Any signed-in role**:
  - every other method;
  - slug reservations and uploads (a contributor must not send `meta` for an initialized engine);
  - `tokens.create` with `upload` (with `edit` only for editors).
