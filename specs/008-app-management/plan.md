# Implementation Plan: App Management

**Branch**: `008-app-management` (from `007-graphemes-words`) | **Date**: 2026-10-13 (amended for contract v2 the same
day) | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/008-app-management/spec.md`

## Summary

A new lazy-loaded **Apps** section: the apps list, an admin-only create/edit form whose schema file is read in the
browser (its `x-schema-version` shown before saving), the app details page (info, read-only schema viewer with
download, admin delete) and its contents table (language filter in `?lang=`, "Outdated" badge, Edit/View, Delete,
Launch), and a content form for editors (name, language, plain-text JSON editor with "Load from file", client-side JSON
parse errors, the server's 422 problems as a `path: message` list). Launching opens the app in a new tab with the
content's absolute public URL in `content`, built by one tested function.

**Contract v2** changes three things. (1) The app form sends name and URL and the API loads the schema from
`<app URL>/content-schema.json`; the file upload becomes a fallback, edit adds "Keep the current schema", and "Load from
the app" on edit is PATCH then reload (research R17). (2) The details page shows `schemaUrl` and `schemaFetchedAt`
and offers admins Reload schema. (3) The content's document editor gets a **Form tab** generated from the app's schema
with react-jsonschema-form (MUI theme, Ajv 2020 validator with the `x-schema-version` keyword) next to the JSON tab,
new contents start from the schema's defaults, the document is validated in the browser before sending, and problems
(browser or server 422) show on their fields and as a list. To stay responsive with a 1–2 MB FTM document the form is
split into a root form and per-item forms for the top-level arrays of objects, all closed until opened (R19). Both API implementations gain the contract's
`apps` and `appContents` namespaces: the in-memory mock (contract rules, a realistic 422, the contract's seed from
fixture files in this project) and the HTTP client (hand-written decoders, contract tests against the fake fetch).
Decisions are in [research.md](./research.md); types and API members in [data-model.md](./data-model.md); manual runs
in [quickstart.md](./quickstart.md).

## Technical Context

**Language/Version**: TypeScript ~6.0 (strict, constitution I flags), React 19

**Primary Dependencies**: MUI 9 (`@mui/material`, `@mui/icons-material`), React Router 7 (declarative), and, new for
contract v2's content form, react-jsonschema-form 6.11 (`@rjsf/core`, `@rjsf/mui`, `@rjsf/utils`,
`@rjsf/validator-ajv8`) and `ajv` 8.20 (see Dependencies below). They load only with the content editor (a lazy chunk).

**Storage**: server via the contract; mock in memory (seed from JSON fixtures under `src/shared/api/mock/fixtures/`).

**Testing**: Jest + jsdom, React Testing Library, `user-event`, `jest-axe`, the `fakeFetch` contract helper.

**Target Platform**: evergreen desktop browsers (as before).

**Project Type**: single-page web app (`src/`).

**Performance Goals**: start-up JS stays ≤ 150 kB gzip (currently 135.7 kB); the section is one lazy chunk and the
document editor another (rjsf + Ajv: ~150 kB gzip as a library build, **163 kB gzip** as the production chunk with our
editor code; it is meant to stay that size: no budget applies to lazy chunks, and it loads only on a content page), loaded only by the content form; the seed fixtures (about 20 kB of
JSON) live in the already-lazy mock chunk. Both tabs stay responsive with a 2 MB document (research R4, R19).

**Constraints**: the contract is fixed (changes only via the orchestrator); the backend is built in parallel, so
contract readings that the contract doesn't pin down are listed under Cross-project needs below; every task commit
passes `npm run verify`.

**Scale/Scope**: a handful of apps, tens of contents per app; lists are rendered without paging.

## Constitution Check

| Principle | Check |
| --- | --- |
| I. Strict types | No `any`; documents are `unknown`, schemas `JsonObject` (`Readonly<Record<string, unknown>>`), narrowed by guards; DTOs decoded by hand-written decoders; unions handled exhaustively. rjsf's generics are instantiated with `unknown` form data and `RJSFSchema`; schema objects cross into rjsf through one typed adapter. ✅ |
| II. Feature-driven | New feature `src/features/apps/` with `index.ts`; pure rules in `model/` (no React); the launch URL builder lives in `src/shared/api/launchUrl.ts` (it uses the API's `publicUrl`, T020); languages come through the existing `useApi().languages`. ✅ |
| III. Colocated specs, test first | Every task writes its `*.spec.ts(x)` cases first, named after the acceptance scenarios; network mocked at the API seam (mock API or `fakeFetch`); `window.open` stubbed at the edge. ✅ |
| IV. Green build | `npm run verify` before each commit. ✅ |
| V. MUI + theme | Existing `shared/ui` wrappers (Button, Badge, Table, Input, NativeSelect, Card); the JSON tab is an MUI `OutlinedInput` with fixed rows; the Form tab is rjsf's MUI theme (`@rjsf/mui`, MUI components under the app's `ThemeProvider`) with MUI `Tabs`, `Accordion` and `RadioGroup` around it; colors from the theme. ✅ |
| VI. Accessibility | Labelled fields and file controls, row actions named after their content ("Launch English – starter levels"), the schema viewer a labelled focusable region, 422 problems in a list inside an alert; `a11y.spec.tsx` covers every new route for each role whose screen differs. ✅ |
| VII. Simplicity & performance | No state library; section lazy with `LoadState` and the section error boundary; the document editor a second lazy boundary (its own loading state, inside the section error boundary); prefetch target `/apps`; start-up graph unchanged. The collection rows are memoised: research R19 measured the need. ✅ |
| VIII. Spec-driven | spec → plan → tasks committed before code; one commit per task. ✅ |
| IX. Dependencies | Five runtime packages for contract v2's schema-generated form, justified below; none changes a Technology Stack row (they build on MUI; they don't replace a stack choice), so no constitution amendment. `npm audit --omit=dev`: 0 vulnerabilities. ✅ |

Re-checked after design (v2 included): no violations; Complexity Tracking is empty.

## Dependencies (Principle IX, contract v2)

| Library | Version | Problem solved | Alternatives considered (incl. DIY / existing deps) | Runtime or dev | Size (gzip) | License |
| ------- | ------- | -------------- | --------------------------------------------------- | -------------- | ----------- | ------- |
| `@rjsf/core` | 6.11.0 | Generates a nested, editable form from any JSON Schema (objects, arrays with add/remove/reorder, `$ref`, `anyOf`, `enum`, defaults), as contract v2 requires | Hand-written renderer (large, error-prone for `$ref`/`anyOf`/defaults); JSON Forms (MUI renderers lag MUI majors); no existing dependency does this | Runtime (lazy) | ~150 kB for the five together (Vite library build, React/MUI/Emotion external); the production editor chunk is 163 kB with our editor code | Apache-2.0 |
| `@rjsf/mui` | 6.11.0 | rjsf's widgets and templates as MUI components (peer `@mui/material ^7 \|\| ^9`), so the form matches the app's theme | rjsf's plain HTML theme (unstyled, off-theme) | Runtime (lazy) | (included above) | Apache-2.0 |
| `@rjsf/utils` | 6.11.0 | rjsf's schema utilities (`getDefaultFormState` for a new content's defaults, template types); a peer of the two above | — (required peer) | Runtime (lazy) | (included above) | Apache-2.0 |
| `@rjsf/validator-ajv8` | 6.11.0 | The validator rjsf needs to resolve `anyOf`/`oneOf` and conditionals while rendering; `customizeValidator` takes the Ajv 2020 class and the `x-schema-version` keyword | Writing an rjsf validator adapter (duplicates this package) | Runtime (lazy) | (included above) | Apache-2.0 |
| `ajv` | 8.20.0 | JSON Schema draft 2020-12 (`ajv/dist/2020`) for the form validator and the browser check before sending, with the server's settings (contract §2) | Already a dependency of `@rjsf/validator-ajv8`; declared directly because the app imports `ajv/dist/2020` | Runtime (lazy) | (included above) | MIT |

## Project Structure

### Documentation (this feature)

```text
specs/008-app-management/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/app-management-contract.md   # verbatim copy of docs/app-management/contract.md (draft v2)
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
│       ├── components/AppListPage.tsx, AppFormPage.tsx, SchemaSourceField.tsx, SchemaFileField.tsx,
│       │   AppDetailPage.tsx, SchemaViewer.tsx, ContentsTable.tsx, ContentFormPage.tsx, ValidationIssues.tsx
│       ├── editor/                   # the lazy document editor chunk (rjsf + Ajv; research R14–R20)
│       │   ├── DocumentEditor.tsx    # Form / JSON tabs over one document
│       │   ├── JsonDocumentField.tsx # the JSON tab (moved from components/ by T011: only the editor uses it)
│       │   ├── formSettings.ts       # shared rjsf settings and templates
│       │   ├── DocumentForm.tsx      # root form + collections (R19)
│       │   ├── CollectionField.tsx   # closed-by-default items, each its own rjsf form
│       │   ├── templates.tsx         # collapsible ArrayFieldItemTemplate for rjsf
│       │   ├── schemaTools.ts        # validators, $ref resolution, split into root/collections, defaults
│       │   └── index.ts
│       ├── model/appRules.ts         # name/URL rules, readSchema, schema file name, isOutdated, paths
│       ├── model/contentRules.ts     # name rule, parseDocument, formatIssue
│       ├── model/documentIssues.ts   # JSON Pointer parsing, issue → field mapping (R16)
│       ├── model/documentText.ts     # parseDocument (the JSON tab's text)
│       └── index.ts
└── shared/
    ├── api/launchUrl.ts              # buildLaunchUrl(appUrl, publicUrl) (the one tested function; T020)
    ├── api/schemaUrl.ts              # schemaUrlFor (contract v2 §4, research R12)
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
4. US2: app form (create/edit): schema loaded from the app by default, file upload fallback, keep on edit.
5. US3: app details (info, schema address and load time, Reload schema, schema viewer, download, delete).
6. US4: contents table (filter, outdated, delete) → content form (JSON editor, load from file, 422 list) → the
   document model (validation, issue mapping, schema splitting; dependencies added) → the Form tab (rjsf, collections,
   collapsible arrays) → wiring both tabs into the content form (defaults, validate before send, problems on fields).
7. US5: Launch.
8. Accessibility checks on the new routes; README; changelog; test plan.

## Cross-project needs (for the orchestrator, to diff against cl-cms-express-api)

The client expects these shapes (all JSON, cookies sent with `credentials: 'include'`, base = `VITE_API_BASE_URL`):

| Call | Request | Success | Errors the UI handles |
| --- | --- | --- | --- |
| `GET /api/apps` | — | 200 `[{ id, name, url, schemaVersion, contentCount, createdAt, updatedAt }]` sorted by name | 401 |
| `POST /api/apps` | `{ name, url }` (schema loaded by the API, v2) or `{ name, url, schema }` (upload fallback) | 201 `App` = `{ id, name, url, schema, schemaVersion, schemaUrl, schemaFetchedAt, createdAt, updatedAt }` | 400, 403, 409, **422 `SCHEMA_FETCH_FAILED`** (envelope message shown) |
| `POST /api/apps/:id/schema/reload` (v2) | no body | 200 `App` | 400 (doesn't compile), 403, 404, **422 `SCHEMA_FETCH_FAILED`** |
| `GET /api/apps/:id` | — | 200 `App` | 404 |
| `PATCH /api/apps/:id` | any of `{ name, url, schema }` (only changed fields; `schema` only when a file was uploaded); followed by the reload above when the form's choice is "Load from the app" | 200 `App` | 400, 403, 404, 409 |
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
  should pick one. **Settled (amended contract, T020)**: the client launches with `publicUrl`.
- `data` that isn't a JSON object: the backend draft answers 400 `VALIDATION_ERROR` (not 422); the client shows the
  message (with its first detail) and the mock does the same.
- **v2**: `schemaUrl` (string, always present) and `schemaFetchedAt` (ISO string or `null`) are **required** in every
  full app answer (`GET`/`POST`/`PATCH /api/apps…`, reload); the client's decoder rejects an app without them. The app
  list is unchanged. A 422 `SCHEMA_FETCH_FAILED` needs only `error.message` (shown as is); no `details` are read.
- **v2**: the browser validates documents with Ajv 2020 in strict mode with the `x-schema-version` keyword, as the
  contract asks of the server, and reports problems with Ajv's `instancePath` and message; the server's 422
  `details`/`errors` should use the same (`path` = `instancePath`), so a problem maps onto the same field from either
  side.
- **v2 question (orchestrator)**: "load from the app on save" on **edit** takes two requests (PATCH, then reload),
  so a reload failure leaves the name/URL change saved; the UI says so. If the orchestrator wants it atomic, the
  contract needs e.g. `PATCH /apps/:id` to load the schema when asked; until then the UI follows the two-request
  reading (research R17).

## Complexity Tracking

None.
