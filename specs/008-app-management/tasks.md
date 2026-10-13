---
description: "Task list for App Management"
---

# Tasks: App Management

**Input**: Design documents from `specs/008-app-management/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/app-management-contract.md](./contracts/app-management-contract.md)

**Amended for contract v2** (2026-10-13): T005 and T006 gain schema loading and reload; T008 becomes the content
form with the JSON tab; T009–T011 (new) add the schema-generated Form tab; Launch and the polish tasks are renumbered
T012–T016. T001–T003 were committed before the amendment (T003 already implements the v2 API layer).

**Tests**: required by Constitution III. Each task writes its colocated `*.spec.ts(x)` cases first (named after the
acceptance scenarios), runs them red, then implements. Test and code ship in the same commit, so every commit passes
`npm run verify`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task serves (US1–US5)

---

## Phase 1: Foundational: launch URL and the API (blocks every story)

- [X] T001 [P] [US5] The launch URL builder `buildLaunchUrl({ appUrl, apiBaseUrl, contentId, origin })` and
  `publicContentUrl(apiBaseUrl, contentId, origin)` in `src/shared/api/launchUrl.ts` (research R3). Spec:
  `launchUrl.spec.ts` (`?` vs `&`, encoding, absolute and relative bases, path-only bases, ids needing encoding).
  (FR-010, US5 scenarios 2–3)
- [X] T002 API types and namespaces (`App`, `AppSummary`, `AppContent`, `ContentSummary`, inputs, patches,
  `JsonObject`, `ValidationIssue`) in `types.ts`; `AppsApi`, `AppContentsApi` in `CmsApi.ts`; `ApiError.issues` in
  `errors.ts`; the mock: fixtures `src/shared/api/mock/fixtures/ftm-content-schema.json` and
  `ftm-english-starter.json`, tables and seed (`db.ts`, `seed.ts`), the contract's rules and the realistic 422 in a new
  `src/shared/api/mock/apps.ts` (research R8), the language delete answering 409 while an app content uses it
  (`catalog.ts`), `createMockApi.ts` (+ `apiBaseUrl` option, from `createApi.ts`); HTTP namespaces as
  `NotImplementedError` stubs until T003. Specs: `mock/apps.spec.ts`, `db.spec.ts` (seed), `createMockApi.spec.ts`
  (language delete guard), `errors.spec.ts`, `createApi.spec.ts`, `http/createHttpApi.spec.ts` (member list). (FR-011)
- [X] T003 HTTP client for the contract (v2): 422 issues from `error.errors` / `error.details` in `transport.ts`
  (research R2); decoders `appSummary`, `app` (with `schemaUrl`, `schemaFetchedAt`), `contentSummary`, `appContent` in
  `dto.ts`; `src/shared/api/http/apps.ts` (paths, methods, bodies, `schema` left out when none is uploaded,
  `reloadSchema` → `POST /api/apps/:id/schema/reload`, `lang` query, `launchUrl` with the base URL), wired in
  `createHttpApi.ts`; contract fixtures in `src/test/contractFixtures.ts`. Contract v2 in the API layer too:
  `schemaUrlFor` in `src/shared/api/schemaUrl.ts` (research R12), `App.schemaUrl`/`schemaFetchedAt`, optional
  `AppInput.schema`, `AppsApi.reloadSchema`, and the mock's schema loading (`fetchSchema` runtime option, research
  R13). Specs: `transport.spec.ts`, `dto.spec.ts`, `apps.spec.ts`, `createHttpApi.spec.ts`, `schemaUrl.spec.ts`,
  `mock/apps.spec.ts`. (FR-011, FR-014, SC-003)

---

## Phase 2: User Story 1 - See the apps the CMS manages (P1)

- [X] T004 [US1] `src/features/apps/`: `components/AppListPage.tsx` (table: name link, URL, schema version, contents,
  updated; "New app" for admins; empty and error states), `model/appRules.ts` (paths), `index.ts`; nav item "Apps" in
  `features/auth/model/permissions.ts`; `loadApps` in `src/app/pages/sectionLoaders.ts`, lazy pages, `/apps` route;
  prefetch target `/apps` in `src/build/prefetchManifest.ts`. Specs: `AppListPage.spec.tsx`, `permissions.spec.ts`,
  `prefetch.spec.ts`, `prefetchManifest.spec.ts` (if it lists targets). (US1 scenarios 1–5, FR-001, FR-002, FR-012)

---

## Phase 3: User Story 2 - Register and edit an app (P1)

- [X] T005 [US2] App rules in `model/appRules.ts` (`appNameProblem`, `appUrlProblem`, `readSchema`); the schema file
  control `components/SchemaFileField.tsx` (file picker, shows the parsed version or the problem); the schema choice
  `components/SchemaSourceField.tsx` (radio group: "Load from the app" with the derived address from `schemaUrlFor`,
  "Upload a schema file" with the file field, and on edit "Keep the current schema"; research R17);
  `components/AppFormPage.tsx` for `/apps/new` and `/apps/:id/edit` (filled from the app, current schema version;
  create sends `{ name, url }` or with the uploaded `schema`; edit sends only changed fields, then `reloadSchema` for
  "Load from the app", reporting a reload failure after a saved PATCH; server errors incl. 422 `SCHEMA_FETCH_FAILED`
  shown; details page opened after save with a toast naming the schema version; not-found state); admin-only routes.
  `fileText` in `src/shared/lib/fileText.ts` (jsdom has no `Blob.text()`). Specs: `appRules.spec.ts`,
  `SchemaFileField.spec.tsx`, `AppFormPage.spec.tsx` (also the schema choice and the not-authorized routes),
  `fileText.spec.ts`. (US2 scenarios 1–10, 12–13, FR-003, FR-004, FR-014)

---

## Phase 4: User Story 3 - Inspect an app and its schema (P1)

- [X] T006 [US3] `components/AppDetailPage.tsx` (`/apps/:id`: name heading, URL link in a new tab, schema version,
  updated, schema address and "Loaded from the app <time>" / "Uploaded as a file"; "Reload schema" for admins with a
  busy state, a toast with the new version, and the server's 422/400 message; Edit and Delete for admins with
  confirmation and the server's 409; not-found state) and `components/SchemaViewer.tsx` (labelled, focusable,
  scrollable region with indented JSON; "Download schema" via a Blob, research R6); `schemaFileName` in `appRules.ts`.
  Specs: `AppDetailPage.spec.tsx`, `SchemaViewer.spec.tsx`, `appRules.spec.ts`. (US3 scenarios 1–6, US2 scenarios
  10–12, FR-005, FR-006, FR-015)

---

## Phase 5: User Story 4 - Manage an app's contents (P1)

- [X] T007 [US4] `components/ContentsTable.tsx` on the details page: columns Name, Language, Schema version, Updated,
  Actions; "Language" filter synced to `?lang=` (replace), unknown codes kept; "Outdated" badge (`isOutdated` in
  `appRules.ts`); "New content" carrying the filter's language; Edit (View for contributors) and Delete with
  confirmation. Specs: `ContentsTable.spec.tsx`, `appRules.spec.ts`. (US4 scenarios 1–6, 12, FR-007)
- [X] T008 [US4] `model/contentRules.ts` (`contentNameProblem`, `parseDocument`, `formatIssue`);
  `components/ValidationIssues.tsx` (the 422 list); `components/ContentFormPage.tsx` for `/apps/:id/contents/new`
  (editors) and `/apps/:id/contents/:contentId` (read-only for contributors): name, language select, uncontrolled
  fixed-rows JSON editor with "Load from file" (research R4; it becomes the JSON tab in T011), client parse errors,
  server 422 list and other errors, Delete; routes. Specs: `contentRules.spec.ts`, `ValidationIssues.spec.tsx`,
  `ContentFormPage.spec.tsx`. (US4 scenarios 7–11, 13–14, FR-008, FR-009)
- [X] T009 [US4] The document model, adding the dependencies (`@rjsf/core`, `@rjsf/mui`, `@rjsf/utils`,
  `@rjsf/validator-ajv8`, `ajv`; plan.md's table) and the Jest mapping to rjsf's ES builds (`jest.config.js`, research
  R14): `model/documentIssues.ts` (JSON Pointer parsing, the `required` re-pointing, resolution against the document,
  routing problems to the root form or a collection item as rjsf `ErrorSchema`s, per-item counts; research R16) and
  `editor/schemaTools.ts` (the rjsf validator per schema with Ajv 2020 and `x-schema-version`, `$id` stripped;
  `validateDocument` with strict Ajv 2020 returning `ValidationIssue[]` or "can't compile"; local `$ref` resolution;
  the root/collections split; schema defaults via `getDefaultFormState`; research R15, R19, R20). Specs:
  `documentIssues.spec.ts`, `schemaTools.spec.ts` (with the FTM fixture schema and the seeded document). (FR-016,
  FR-017, FR-018)
- [X] T010 [US4] The Form tab in the lazy `editor/` chunk: `editor/templates.tsx` (collapsible
  `ArrayFieldItemTemplate`: object/array items closed by default, rjsf's add/remove/move buttons named after the
  item), `editor/CollectionField.tsx` (a top-level array of objects as closed items, each opened item its own rjsf
  form over the item; Add/Remove/Move up/Move down; stable keys; memoised rows; problem counts on headers),
  `editor/DocumentForm.tsx` (root form + collections, read-only mode, `extraErrors` from T009's routing),
  `editor/formSettings.ts` (shared form settings; headings `h3` and help as text, so headings don't skip levels),
  `editor/index.ts`. Specs: `templates.spec.tsx`, `DocumentForm.spec.tsx` (also covers `CollectionField`; labels and
  help from title/description, controls per type, add/remove/reorder/collapse, problems on fields and counts, the full
  FTM English-shaped document of 150 levels renders only closed headers and a change re-processes one item).
  (US4 scenarios 15–16, 20–21, FR-016, FR-018, FR-019, SC-004)
- [X] T011 [US4] `editor/DocumentEditor.tsx` (Form / JSON tabs over one document, research R18) wired into
  `ContentFormPage.tsx` behind a lazy boundary (loading state, section error boundary): new contents start from the
  schema's defaults, save validates in the browser first (nothing sent with problems; "can't compile" sends unchecked
  with a notice), browser and server 422 problems shown on fields and listed, Load from file on the JSON tab, invalid
  JSON blocks switching to Form. Spec: `ContentFormPage.spec.tsx` (drives the editor through the page). (US4 scenarios 7–11,
  17–19, 21, FR-008, FR-009, FR-016, FR-017, FR-018, FR-012)

---

## Phase 6: User Story 5 - Launch an app with a content (P2)

- [X] T012 [US5] "Launch" in each contents row: `window.open(api.appContents.launchUrl(app.url, content.id), '_blank',
  'noopener,noreferrer')`, named after the content. Spec: `ContentsTable.spec.tsx` (window.open stubbed; both API
  implementations build the same address). (US5 scenario 1, FR-010)

---

## Phase 7: Polish

- [X] T013 Accessibility checks for every new route and role whose screen differs (`/apps`, `/apps/app-ftm`,
  `/apps/app-ftm/contents/ac-ftm-en-starter` with the Form tab and an opened level, the JSON tab, the admin and editor
  forms, the not-authorized screens) in `src/app/a11y.spec.tsx`. (FR-013, SC-002)
- [X] T014 README: the Apps section in Routes, schema loading and the Form tab, and what a launched app can reach in
  mock mode (quickstart.md); env.README.md: `VITE_API_BASE_URL` also sets launch addresses in mock mode; plan.md's
  structure brought up to date (the editor's files).
- [X] T015 Update `CHANGELOG.md` under `[Unreleased]` (Added: App management; the new dependencies), linking the spec
  folder.
- [X] T016 Generate `specs/008-app-management/test-plan.md` from `.specify/templates/test-plan-template.md`
  (traceability for every acceptance scenario, coverage, `npm run verify` results).

## Phase 8: Follow-ups

- [X] T017 Re-sync the mock seed to FTM content schema 2.0.0 (ftm-cms commit 6e50ea5d: no `$id`, a `title` on every
  property, defaults, `targetstones` items a plain `$ref`): `src/shared/api/mock/fixtures/ftm-content-schema.json`
  (byte copy, sha256 e9f06506…691dc0), the seeded app's schema version 2.0.0 in specs and docs, the contract copy
  re-taken from `docs/app-management/contract.md`. Specs: `mock/apps.spec.ts` and the Apps pages' specs (seeded
  version). (FR-011)

- [X] T018 Align the client and mock with the finished API (cl-cms-express-api 010): the mock's 422 message
  ("Content does not match the app schema <version> (<n> problems)", at most 50 problems listed) and
  `SCHEMA_FETCH_FAILED` message ("Could not fetch the app schema from <schemaUrl>: <reason>"); the seeded English
  content's id is the API seed's `50000000-0000-4000-8000-000000000001`; contents' `publicUrl` is tolerated (and
  ignored, research R3); the content form explains that an outdated content must match the app's current schema to
  be saved, even renamed, and turns a 413 into "too large (at most 5 MB)". Specs: `mock/apps.spec.ts`,
  `ContentFormPage.spec.tsx`, the specs naming the messages or the seed id. (FR-009, FR-011)

- [X] T019 Fix T011: the content page's specs wait up to 12 s for the editor's first lazy load (rjsf and Ajv compiled
  for Jest), which exceeded Testing Library's 5 s default on an instrumented coverage run. Spec:
  `ContentFormPage.spec.tsx`.

## Phase 9: QA round 1 (amended contract)

- [X] T020 Fix T001/T003/T012: launch from the content's `publicUrl` (amended contract). Decode `publicUrl` on
  `ContentSummary`/`AppContent`; the mock produces it; `buildLaunchUrl(appUrl, publicUrl)` uses `URL` and
  `searchParams.set('content', …)`, keeping parameters and the hash; `appContents.launchUrl` and the client-side
  public address are removed. Specs: `launchUrl.spec.ts`, `http/apps.spec.ts`, `dto.spec.ts`, `createHttpApi.spec.ts`,
  `mock/apps.spec.ts`, `ContentsTable.spec.tsx`. (US5, FR-010)
- [X] T021 Fix T003/T005: `schemaUrlFor` strips userinfo and drops a last path segment containing a `.`
  (amended §4); the app form refuses a URL with a username or password, as the mock does. Specs: `schemaUrl.spec.ts`,
  `appRules.spec.ts`, `mock/apps.spec.ts`. (FR-003, FR-014)
- [X] T022 Fix T011: problems shown on fields are cleared when the JSON tab or Load from file replaces the document.
  Spec: `ContentFormPage.spec.tsx`. (FR-018)
- [X] T023 Fix T005/T006/T008: a 400 on a malformed `id`/`contentId` is shown as "not found"; the mock's seeded app id
  is the API seed's `40000000-0000-4000-8000-000000000001`. Specs: the Apps pages' specs, `mock/apps.spec.ts`.
  (US2 scenario 12, US4 scenario 14)
- [X] T024 Fix T007/T008: the contents filter and the content's language select get names distinct from the header's
  "Language" picker. Specs: `ContentsTable.spec.tsx`, `ContentFormPage.spec.tsx`, `a11y.spec.tsx`. (FR-013)
- [X] T028 Fix T024: its accessibility check read `HTMLElement.labels`, which the type checker rejects (commit
  ce9ec70 fails `npm run typecheck`); the check now finds each select's `<label for>`. Spec: `a11y.spec.tsx`.
- [X] T025 Fix T002/T009: an extra property reads `must NOT have additional property "x"` (the API's wording) in the
  mock and the browser check. Specs: `mock/apps.spec.ts`, `schemaTools.spec.ts`. (FR-017)
- [X] T026 Fix T010/T016: a generated ~1–2 MB FTM-shaped document case (structure, JSON-tab load and paste), the
  timings in test-plan.md, and plan.md's editor chunk size (163 kB gzip). Specs: `DocumentForm.spec.tsx`,
  `ContentFormPage.spec.tsx`. (SC-004, FR-019)
- [X] T027 Fix T005: `/apps/:id/edit` as a contributor shows not authorized. Spec: `AppFormPage.spec.tsx`. (US2
  scenario 10)

- [X] T029 Bring `CHANGELOG.md` and `test-plan.md` up to date with QA round 1 (Launch from `publicUrl`, new rows,
  verify and coverage results, known gaps).

## Phase 10: QA round 2

- [X] T030 Fix T022: after the JSON tab's text replaced the document (or a file was loaded), its text becomes the new
  baseline, so a later tab switch doesn't clear the problems a save from the JSON tab just set (browser check or
  server 422). Spec: `ContentFormPage.spec.tsx`. (FR-018)

## Dependencies

- T001 → T002 (the mock's `launchUrl`) → T003.
- T017 (the seed re-sync) was taken after T006, before T007; T018 (alignment with the finished API) after T014.
- T002 → T003 → T004 → T005, T006 → T007 → T008 → T009 → T010 → T011 → T012 → T013 → T014 → T015 → T016.
- T005 and T006 touch different files but both edit `appRules.ts` and `routes.tsx`; run them in order.
