# Contract: `CmsApi` over HTTP (as implemented)

**Normative contract**: `cl-cms-express-api/docs/openapi.yaml` v0.3.0 (branch `004-production-hardening`, commit `6317388`),
with its SPA mapping `specs/002-cms-api-contract/contracts/spa-cmsapi-mapping.md`. Both projects follow it (D1). If
this file and the API's contract disagree, the API's contract wins and this file is out of date.

**Code**: `src/shared/api/http/` (`createHttpApi.ts` composes one file per namespace).

## Transport rules

| Situation | Result |
| --------- | ------ |
| Every request | `credentials: 'include'`, `Accept: application/json`; a JSON body adds `Content-Type: application/json` |
| `fetch` rejects | `NetworkError`, original failure as `cause` |
| 401 (any path except `GET /api/me`) | `SessionExpiredError` |
| 401 on `GET /api/me` (never expected) | read as signed out |
| Other non-2xx | `ApiError(body.error.message, status)`, or `HTTP <status>` without the envelope |
| 429, or 409 with `Retry-After` | the message plus "Try again in N s." (no automatic retry) |
| Any error answer or unexpected answer with an `X-Request-Id` | the message ends with `(request <X-Request-Id>)` (spec 005 widened this from 5xx, 429 and unexpected answers to every error answer); `ApiError.requestId` is set on every failure that has one |
| 204 | success, no value |
| 2xx that isn't JSON or fails its decoder | `ApiError("The CMS server sent an unexpected answer (<field>: expected <type>).", status)` |

## Operations

| `CmsApi` | Request | Answer → result |
| -------- | ------- | --------------- |
| `session.getSession()` | `GET /api/me` | `{ configured: provider === 'google', user }`; remembers `provider` |
| `session.signOut()` | `DELETE /api/session` | 204 |
| `session.signIn` | — | provider `mock` → `{ kind: 'mock', signInAs(role) }` = `POST /api/session {role}` → session; otherwise `{ kind: 'redirect', url: baseUrl + '/api/session/google' }` (placeholder, see mismatches) |
| `languages.list()` | `GET /api/languages` | `Language[]` (code, names, description) |
| `languages.listWithCounts()` | `GET /api/languages` | `LanguageWithCounts[]` |
| `languages.create(input)` | `POST /api/languages {code, displayName, displayNameNative, description}` | 201 |
| `languages.update(code, input)` | `PATCH /api/languages/{code} {displayName, displayNameNative, description}` | 200 |
| `languages.remove(code)` | `DELETE /api/languages/{code}` | 204 |
| `content.inventory()` | `GET /api/content-items` | `InventoryItem[]` |
| `content.engines()` | `GET /api/engines` | `Engine[]` |
| `content.setOrientation(slug, o)` | `PATCH /api/engines/{slug} {orientation}` | `engine.orientation` |
| `content.updateNotes(id, notes)` | `PATCH /api/content-items/{id} {versionNotes}` | `item.versionNotes` |
| `content.promote(id)` | `POST /api/content-items/{id}/promotion` | body ignored |
| `content.previewDemote(id)` | `POST /api/content-items/{id}/demotion?dryRun=true` | `cascaded` → `ContentRef[]` |
| `content.demote(id)` | `POST /api/content-items/{id}/demotion` | `cascaded` → `ContentRef[]` |
| `content.iconUrl(id)` | — | `baseUrl + '/api/content-items/' + id + '/icon'` (same-origin `<img>`, cookie sent) |
| `content.previewInfo(id)` | `POST /api/content-items/{id}/previews` | `{ title, channel, orientation, entryUrl: baseUrl + entryUrl }`, after a pre-flight `GET entryUrl` (`credentials: 'omit'`); a non-2xx is `ApiError('Preview entry failed (HTTP n): …')` |
| `slugs.engines()` | `GET /api/engine-slugs` | `ReservedEngine[]` |
| `slugs.cores()` | `GET /api/core-slugs` | `ReservedCore[]` |
| `slugs.reserveEngine(slug)` | `POST /api/engine-slugs {slug, confirmed: true}` | 201 |
| `slugs.reserveCore(engineSlug, slug)` | `POST /api/core-slugs {engineSlug, slug, confirmed: true}` | 201 |
| `uploads.uploadEngine(u)` | `POST /api/content-items` multipart `kind=engine, engineSlug, versionNotes, file` (+ `title, urlTemplate, hasCoreLevel 'true'/'false', orientation` when `u.meta`) + `Idempotency-Key` | `answer.item` |
| `uploads.uploadCore(u)` | `POST /api/content-items` multipart `kind=core, engineSlug, bookSlug, bookTitle, versionNotes, file` + `Idempotency-Key` | `answer.item` |
| `uploads.uploadLanguagePack(u)` | `POST /api/content-items` multipart `kind=lang, engineSlug, langCode, bookSlug` (only when not null), `versionNotes, file, icon?` + `Idempotency-Key` | `answer.item` |
| `manifests.list()` | `GET /api/manifests` | `ManifestSummary[]`; remembers each `publicUrl` |
| `manifests.get(id)` | `GET /api/manifests/{id}` | `{ manifest, resolved }` (each resolved entry without `entry`); remembers `publicUrl` |
| `manifests.create(draft)` | `POST /api/manifests <draft>` | as `get` |
| `manifests.update(id, draft)` | `PATCH /api/manifests/{id} <draft>` | as `get` |
| `manifests.remove(id)` | `DELETE /api/manifests/{id}` | 204 |
| `manifests.validate(entries)` | `POST /api/manifests/validation {entries}` | `resolved` (without `entry`) |
| `manifests.publicUrl(id)` | — | remembered `publicUrl`; else `publicBaseUrl + '/static/manifests/' + id + '.json'` once the delivery status is known; else `''` |
| `publish.status()` | `GET /api/publishing` | `DeliveryStatus` (remembers `publicBaseUrl`) |
| `publish.changes()` | `GET /api/publishing/changes` | `StaticChanges` |
| `publish.rebuild()` | `POST /api/publishing/rebuild-requests {mode: 'full', fresh: true}` | 202 |
| `publish.publish()` | `POST /api/publishing/publish-requests` | 202 |
| `tokens.listOwn()` | `GET /api/mcp-tokens` | `McpToken[]` |
| `tokens.listAll()` | `GET /api/mcp-tokens?scope=all` | `McpToken[]` |
| `tokens.create(input)` | `POST /api/mcp-tokens {name, permission}` | `{ token, record }` from the flat answer |
| `tokens.removeOwn(id)` / `removeAny(id)` | `DELETE /api/mcp-tokens/{id}` | 204 |
| `users.list()` | `GET /api/users` | `AllowedUser[]` |
| `users.add(input)` | `POST /api/users {email, note, role}` | 201 (`note: ''` is stored as null by the server) |
| `users.update(email, patch)` | `PATCH /api/users/{email} {role?, autoAddManifest?}` | `AllowedUser` |
| `users.remove(email)` | `DELETE /api/users/{email}` | 204 |

> **Superseded by [spec 019](../../019-lang-pack-icon-required/spec.md) (2026-11-19, CLT-238)**: `icon` is required for `uploads.uploadLanguagePack` (the API answers 400 without it); `icon?` above is kept for history.

Path segments are encoded with `encodeURIComponent`.

## Mismatches between the contract and `CmsApi`

Each is handled in the client without changing a page; the backend or a later spec may want to settle them.

1. **No Google sign-in endpoint** in v0.3.0 either. `session.signIn` for `provider: 'google'` points at a placeholder,
   `/api/session/google` (F-LATER-1 / B-LATER-2 must define it, and a return URL to the SPA).
2. **`configured` is derived** (`provider === 'google'`). With mock sign-in the sign-in screen shows the "Google
   sign-in is not configured" notice above the role picker. Accurate, but a `configured`/`googleConfigured` flag in
   `Session` would let it say more.
3. **`manifests.publicUrl` is synchronous**, the contract only reports `publicUrl` inside manifest answers. Handled by
   remembering it (R6).
4. **Separate origins (M1) break icons and previews.** `GET /api/content-items/{id}/icon` is cookie-authenticated,
   which an `<img>` only sends on the same origin, so icons would fall back to the play glyph. Previews would fail too:
   the API serves the entry with a `frame-ancestors` CSP (the SPA's origin would have to be allowed) and without CORS,
   so the client's pre-flight `GET` of the entry could not read the answer. Same origin (the dev proxy, or M1 =
   same origin) avoids both; separate origins need API changes.
5. **`UserType` is free text** in the contract but was a closed union in the SPA (`child`/`parent`/`both`). Resolved
   (T031): `ManifestEntry.userType` is `EntryUserType` (a known value or any other text); unknown values are kept,
   shown as "(unknown: <value>)" in the entry's user type select, and sent back unchanged on save.
6. **`languages.list()` and `listWithCounts()` both read `GET /api/languages`** (no lighter list). Fine, noted.
7. **`users.add` can't set `autoAddManifest`**: `NewAllowedUser` has no such field, so the server's default (the
   all-development manifest) always applies at creation.
8. **`tokens.removeOwn` and `removeAny` are one endpoint.** The role decides; the SPA keeps both names.
9. **`ManifestDraft` is sent whole on `PATCH`**, though the contract allows partial updates. Matches the editor.
10. **Upload results are reduced to the item.** `UploadResult.autoAddedTo` (the manifest the tile joined) and `deduped`
    have no place in `CmsApi`'s `InventoryItem` result, so the CMS can't say "added to <manifest>" or "already
    uploaded". Surfacing them needs a `CmsApi` and page change.
11. **Preview expiry is invisible.** `PreviewInfo` has no `expiresAt`; the client requests a new preview each time the
    dialog opens, but an open dialog isn't refreshed after 30 minutes. The preview channel is the server's default
    (`development`); `CmsApi.previewInfo` has no channel argument.
12. **Preview console depends on the entry page.** The dialog's console shows `postMessage({type: 'cr-preview-log',
    level, msg})` messages from the frame (accepted by source, so the sandbox's `null` origin is fine). Resolved on the
    API side: the backend is adding the POC's inline bridge (`console.*`, `error`, `unhandledrejection`, in the
    `lib/htmlPatch.ts` shape). On the SPA side, T033 keeps the frame after the 25 s watchdog, so a late bridge or a
    slow game is still visible.
13. **Rate-limit and in-flight retries are manual.** 429 and 409 + `Retry-After` produce a message only.
