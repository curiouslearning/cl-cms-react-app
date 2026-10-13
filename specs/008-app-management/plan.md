# Implementation Plan: App Management

**Branch**: `008-app-management` (from `007-graphemes-words`) | **Date**: 2026-10-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/008-app-management/spec.md`

## Summary

A new lazy-loaded **Apps** section: the apps list, an admin-only create/edit form whose schema file is read in the
browser (its `x-schema-version` shown before saving), the app details page (info, read-only schema viewer with
download, admin delete) and its contents table (language filter in `?lang=`, "Outdated" badge, Edit/View, Delete,
Launch), and a content form for editors (name, language, plain-text JSON editor with "Load from file", client-side JSON
parse errors, the server's 422 problems as a `path: message` list). Launching opens the app in a new tab with the
content's absolute public URL in `content`, built by one tested function. Both API implementations gain the contract's
`apps` and `appContents` namespaces: the in-memory mock (contract rules, a realistic 422, the contract's seed from
fixture files in this project) and the HTTP client (hand-written decoders, contract tests against the fake fetch).
Decisions are in [research.md](./research.md); types and API members in [data-model.md](./data-model.md); manual runs
in [quickstart.md](./quickstart.md).

## Technical Context

**Language/Version**: TypeScript ~6.0 (strict, constitution I flags), React 19

**Primary Dependencies**: existing only: MUI 9 (`@mui/material`, `@mui/icons-material`), React Router 7 (declarative).
**No new dependency.** (No JSON Schema validator in the browser: the server is the authority, research R8.)

**Storage**: server via the contract; mock in memory (seed from JSON fixtures under `src/shared/api/mock/fixtures/`).

**Testing**: Jest + jsdom, React Testing Library, `user-event`, `jest-axe`, the `fakeFetch` contract helper.

**Target Platform**: evergreen desktop browsers (as before).

**Project Type**: single-page web app (`src/`).

**Performance Goals**: start-up JS stays ≤ 150 kB gzip (currently 134.68 kB); the section is one lazy chunk; the seed
fixtures (about 20 kB of JSON) live in the already-lazy mock chunk. The JSON editor stays responsive with a 2 MB
document (research R4).

**Constraints**: the contract is fixed (changes only via the orchestrator); the backend is built in parallel, so
contract readings that the contract doesn't pin down are listed under Cross-project needs below; every task commit
passes `npm run verify`.

**Scale/Scope**: a handful of apps, tens of contents per app; lists are rendered without paging.

## Constitution Check

| Principle | Check |
| --- | --- |
| I. Strict types | No `any`; documents are `unknown`, schemas `JsonObject` (`Readonly<Record<string, unknown>>`), narrowed by guards; DTOs decoded by hand-written decoders; unions handled exhaustively. ✅ |
| II. Feature-driven | New feature `src/features/apps/` with `index.ts`; pure rules in `model/` (no React); the launch URL builder is API knowledge (the base URL) and lives in `src/shared/api/launchUrl.ts`; languages come through the existing `useApi().languages`. ✅ |
| III. Colocated specs, test first | Every task writes its `*.spec.ts(x)` cases first, named after the acceptance scenarios; network mocked at the API seam (mock API or `fakeFetch`); `window.open` stubbed at the edge. ✅ |
| IV. Green build | `npm run verify` before each commit. ✅ |
| V. MUI + theme | Existing `shared/ui` wrappers (Button, Badge, Table, Input, NativeSelect, Card); the editor is an MUI `OutlinedInput` with fixed rows; colors from the theme. ✅ |
| VI. Accessibility | Labelled fields and file controls, row actions named after their content ("Launch English – starter levels"), the schema viewer a labelled focusable region, 422 problems in a list inside an alert; `a11y.spec.tsx` covers every new route for each role whose screen differs. ✅ |
| VII. Simplicity & performance | No state library; section lazy with `LoadState` and the section error boundary; prefetch target `/apps`; start-up graph unchanged. ✅ |
| VIII. Spec-driven | spec → plan → tasks committed before code; one commit per task. ✅ |
| IX. Dependencies | None added. ✅ |

Re-checked after design: no violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/008-app-management/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/app-management-contract.md   # verbatim copy of docs/app-management/contract.md (draft v1)
├── checklists/requirements.md
├── tasks.md
└── test-plan.md                            # last task
```

### Source Code

```text
src/
├── app/
│   ├── routes.tsx                    # + /apps, /apps/new, /apps/:id, /apps/:id/edit, /apps/:id/contents/new, /apps/:id/contents/:contentId
│   ├── pages/lazyPages.ts            # + AppListPage, AppFormPage, AppDetailPage, ContentFormPage
│   ├── pages/sectionLoaders.ts       # + loadApps
│   └── a11y.spec.tsx                 # + the new routes
├── build/prefetchManifest.ts         # + '/apps'
├── features/
│   ├── auth/model/permissions.ts     # + nav item "Apps"
│   └── apps/
│       ├── components/AppListPage.tsx, AppFormPage.tsx, SchemaFileField.tsx, AppDetailPage.tsx,
│       │   SchemaViewer.tsx, ContentsTable.tsx, ContentFormPage.tsx, ValidationIssues.tsx
│       ├── model/appRules.ts         # name/URL rules, readSchema, schema file name, isOutdated, paths
│       ├── model/contentRules.ts     # name rule, parseDocument, formatIssue
│       └── index.ts
└── shared/
    ├── api/launchUrl.ts              # buildLaunchUrl / publicContentUrl (the one tested function)
    ├── api/types.ts, CmsApi.ts       # + App, AppSummary, AppContent, ContentSummary, inputs; `apps`, `appContents`
    ├── api/errors.ts                 # + ApiError.issues (ValidationIssue[])
    ├── api/createApi.ts              # passes VITE_API_BASE_URL to the mock too (launch URLs)
    ├── api/http/transport.ts         # + 422 issues from error.errors / error.details
    ├── api/http/dto.ts               # + app, appSummary, appContent, contentSummary decoders
    ├── api/http/apps.ts (+ spec), createHttpApi.ts
    └── api/mock/db.ts, seed.ts, apps.ts (+ spec), fixtures/ftm-content-schema.json, fixtures/ftm-english-starter.json, createMockApi.ts
```

**Structure Decision**: the existing single-project layout; one new feature folder.

## Delivery order

1. The launch URL builder (pure, shared).
2. API: types, interfaces, `ApiError.issues`, the mock (fixtures, seed, rules, 422) with temporary HTTP stubs; then the
   real HTTP namespaces.
3. US1: apps list, nav, section wiring.
4. US2: app form (create/edit) with the schema file field.
5. US3: app details (info, schema viewer, download, delete).
6. US4: contents table (filter, outdated, delete) → content form (editor, load from file, 422 list).
7. US5: Launch.
8. Accessibility checks on the new routes; README; changelog; test plan.

## Cross-project needs (for the orchestrator, to diff against cl-cms-express-api)

The client expects these shapes (all JSON, cookies sent with `credentials: 'include'`, base = `VITE_API_BASE_URL`):

| Call | Request | Success | Errors the UI handles |
| --- | --- | --- | --- |
| `GET /api/apps` | — | 200 `[{ id, name, url, schemaVersion, contentCount, createdAt, updatedAt }]` sorted by name | 401 |
| `POST /api/apps` | `{ name, url, schema }` | 201 `App` = `{ id, name, url, schema, schemaVersion, createdAt, updatedAt }` | 400, 403, 409 (envelope message shown) |
| `GET /api/apps/:id` | — | 200 `App` | 404 |
| `PATCH /api/apps/:id` | any of `{ name, url, schema }` (only changed fields; `schema` only when a new file was picked) | 200 `App` | 400, 403, 404, 409 |
| `DELETE /api/apps/:id` | — | 204 | 403, 404, 409 |
| `GET /api/apps/:id/contents[?lang=<code>]` | — | 200 `[{ id, appId, name, langCode, schemaVersion, createdAt, updatedAt }]` | 404 |
| `POST /api/apps/:id/contents` | `{ name, langCode, data }` | 201 `AppContent` = summary + `data` | 400, 403, 409, **422** |
| `GET /api/apps/:id/contents/:contentId` | — | 200 `AppContent` | 404 |
| `PATCH /api/apps/:id/contents/:contentId` | `{ name, langCode, data }` (always all three: saving re-validates and stamps the current schema version) | 200 `AppContent` | 400, 403, 404, 409, **422** |
| `DELETE /api/apps/:id/contents/:contentId` | — | 204 | 403, 404 |
| `GET /api/public/contents/:contentId` (launched app, not the CMS) | — | 200 raw `data` | 404 |

- Envelope: `{ error: { code, message, details? } }`. For **422**, the client reads the problems from
  `error.errors` and, if absent, `error.details`: an array of `{ path, message }`, `path` a JSON-pointer string
  (Ajv's `instancePath`, e.g. `/Levels/0/LevelMeta`; `""` = the whole document) or an array of keys. The UI shows
  `error.message` plus one `path: message` line per problem.
- Fields the client ignores (decoded loosely or dropped): `createdBy`, `updatedBy`. Times are ISO strings.
- Document size: the editor is built for documents up to about 2 MB. The API's JSON body limit (currently
  `express.json({ limit: '100kb' })`) must be raised for `POST`/`PATCH /api/apps/:id/contents*` (and for app schemas),
  or saves will fail with 413.
- Launch URL: as the brief requires, the frontend builds `<VITE_API_BASE_URL or CMS origin>/api/public/contents/<id>`
  itself and does not read a public base URL from the API. **Divergence**: the backend's draft spec 010 adds a
  `publicUrl` field to every content (`<PUBLIC_API_BASE>/api/public/contents/<id>`) and expects the frontend to use
  it. The client ignores that field today; switching is a change to `appContents.launchUrl` only. The orchestrator
  should pick one.
- `data` that isn't a JSON object: the backend draft answers 400 `VALIDATION_ERROR` (not 422); the client shows the
  message (with its first detail) and the mock does the same.

## Complexity Tracking

None.
