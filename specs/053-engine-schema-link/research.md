# Research: Link a schema app to its engine

Sources read: the API's `specs/040-engine-schema/spec.md`, `docs/openapi.yaml` (`/api/apps`, `/api/apps/{id}`,
`/api/engines/{slug}/schema`, `AppEngineSlug`, `AppSummary`, `EngineGameplaySchema`, responses `Conflict` and
`SchemaVersionConflict`), `src/features/apps/apps.service.ts` and `apps.validation.ts` (read-only).

## R1. Where the link is written

- **Decision**: `PATCH /api/apps/{id}` with `{ "engineSlug": "<slug>" }` or `{ "engineSlug": null }`, admins only.
- **Rationale**: the API has no engine-side write; the link is an app field (spec 040, FR-003).
- **Alternatives**: linking on `POST /api/apps` too. Rejected for now: one place to link (the app page) keeps the rules
  and errors in one card; the admin links right after creating.

## R2. What the API answers

- Unknown or reserved-but-not-uploaded engine: 400 `VALIDATION_ERROR`, message `Unknown engine "<slug>"`,
  `details: [{ path: ['engineSlug'], message: 'Unknown engine "<slug>"' }]` (`ValidationError` in the service). A
  malformed body (empty slug, over 64 characters) is the same code from the request schema.
- Engine held by another app: 409 `ENGINE_ALREADY_LINKED`, message `The engine "<slug>" is already linked to the app
  "<name>"`, `details: { engineSlug, appId, appName }` (`appId`/`appName` may be null).
- Same engine again: 200 no-op. `null`: unlinks. Slug trimmed; empty or over 64 characters: 400.
- Non-admin: 403.
- **Decision**: show the 409 from its details (app name and a link to `/apps/<appId>`), everything else as the server's
  message (`errorMessage`), as the rest of the app does (UISPEC §7.4).

## R3. Which engines to offer

- **Decision**: `api.content.engines()` (`GET /api/engines`: the initialized engines, as the API's link rule requires)
  and `api.apps.list()` for which app holds each engine. An engine held by another app is a disabled option labelled
  with that app's name.
- **Alternatives**: `GET /api/engines/{slug}/schema` per engine. Rejected: N requests for what one list already says.

## R4. `GET /api/engines/{slug}/schema`

- **Decision**: not added to the client in this part. No screen here needs it (the link is on the app); the
  structure editor (F8) will add it with its first use (Constitution VII, YAGNI).

## R5. Older API without `engineSlug`

- **Decision**: decode with `withDefault(nullable(string), null)`: an absent field reads as "not linked", so the Game
  library still loads against an older API.

## R6. Docs mismatch noticed (API, not changed here)

- `PATCH /api/apps/{id}` lists its 409 as `SchemaVersionConflict`, whose description includes
  `ENGINE_ALREADY_LINKED`; `POST /api/apps` lists `Conflict`, which includes it too. Consistent with the code; no
  mismatch found that affects this part.
