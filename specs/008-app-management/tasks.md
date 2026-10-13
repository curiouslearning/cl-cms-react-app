---
description: "Task list for App Management"
---

# Tasks: App Management

**Input**: Design documents from `specs/008-app-management/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/app-management-contract.md](./contracts/app-management-contract.md)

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

- [ ] T004 [US1] `src/features/apps/`: `components/AppListPage.tsx` (table: name link, URL, schema version, contents,
  updated; "New app" for admins; empty and error states), `model/appRules.ts` (paths), `index.ts`; nav item "Apps" in
  `features/auth/model/permissions.ts`; `loadApps` in `src/app/pages/sectionLoaders.ts`, lazy pages, `/apps` route;
  prefetch target `/apps` in `src/build/prefetchManifest.ts`. Specs: `AppListPage.spec.tsx`, `permissions.spec.ts`,
  `prefetch.spec.ts`, `prefetchManifest.spec.ts` (if it lists targets). (US1 scenarios 1–5, FR-001, FR-002, FR-012)

---

## Phase 3: User Story 2 - Register and edit an app (P1)

- [ ] T005 [US2] App rules in `model/appRules.ts` (`appNameProblem`, `appUrlProblem`, `readSchema`); the schema file
  control `components/SchemaFileField.tsx` (file picker, shows the parsed version or the problem);
  `components/AppFormPage.tsx` for `/apps/new` and `/apps/:id/edit` (filled from the app, current schema version, only
  changed fields sent, server errors shown, details page opened after save, not-found state); admin-only routes.
  Specs: `appRules.spec.ts`, `SchemaFileField.spec.tsx`, `AppFormPage.spec.tsx`, `routes.spec.tsx` (not authorized for
  user). (US2 scenarios 1–10, 12, FR-003, FR-004)

---

## Phase 4: User Story 3 - Inspect an app and its schema (P1)

- [ ] T006 [US3] `components/AppDetailPage.tsx` (`/apps/:id`: name heading, URL link in a new tab, schema version,
  updated; Edit and Delete for admins with confirmation and the server's 409; not-found state) and
  `components/SchemaViewer.tsx` (labelled, focusable, scrollable region with indented JSON; "Download schema" via a
  Blob, research R6); `schemaFileName` in `appRules.ts`. Specs: `AppDetailPage.spec.tsx`, `SchemaViewer.spec.tsx`,
  `appRules.spec.ts`. (US3 scenarios 1–3, US2 scenarios 10–12, FR-005, FR-006)

---

## Phase 5: User Story 4 - Manage an app's contents (P1)

- [ ] T007 [US4] `components/ContentsTable.tsx` on the details page: columns Name, Language, Schema version, Updated,
  Actions; "Language" filter synced to `?lang=` (replace), unknown codes kept; "Outdated" badge (`isOutdated` in
  `appRules.ts`); "New content" carrying the filter's language; Edit (View for contributors) and Delete with
  confirmation. Specs: `ContentsTable.spec.tsx`, `appRules.spec.ts`. (US4 scenarios 1–6, 12, FR-007)
- [ ] T008 [US4] `model/contentRules.ts` (`contentNameProblem`, `parseDocument`, `formatIssue`);
  `components/ValidationIssues.tsx` (the 422 list); `components/ContentFormPage.tsx` for `/apps/:id/contents/new`
  (editors) and `/apps/:id/contents/:contentId` (read-only for contributors): name, language select, uncontrolled
  fixed-rows JSON editor with "Load from file" (research R4), client parse errors, server 422 list and other errors,
  Delete; routes. Specs: `contentRules.spec.ts`, `ValidationIssues.spec.tsx`, `ContentFormPage.spec.tsx`. (US4
  scenarios 7–11, 13–14, FR-008, FR-009, SC-004)

---

## Phase 6: User Story 5 - Launch an app with a content (P2)

- [ ] T009 [US5] "Launch" in each contents row: `window.open(api.appContents.launchUrl(app.url, content.id), '_blank',
  'noopener,noreferrer')`, named after the content. Spec: `ContentsTable.spec.tsx` (window.open stubbed; both API
  implementations build the same address). (US5 scenario 1, FR-010)

---

## Phase 7: Polish

- [ ] T010 Accessibility checks for every new route and role whose screen differs (`/apps`, `/apps/app-ftm`,
  `/apps/app-ftm/contents/ac-ftm-en-starter`, the admin and editor forms, the not-authorized screens) in
  `src/app/a11y.spec.tsx`. (FR-013, SC-002)
- [ ] T011 README: the Apps section in Routes, and what a launched app can reach in mock mode (quickstart.md);
  env.README.md: `VITE_API_BASE_URL` also sets launch addresses in mock mode.
- [ ] T012 Update `CHANGELOG.md` under `[Unreleased]` (Added: App management), linking the spec folder.
- [ ] T013 Generate `specs/008-app-management/test-plan.md` from `.specify/templates/test-plan-template.md`
  (traceability for every acceptance scenario, coverage, `npm run verify` results).

## Dependencies

- T001 → T002 (the mock's `launchUrl`) → T003.
- T002 → T004 → T005, T006 → T007 → T008, T009 → T010 → T011 → T012 → T013.
- T005 and T006 touch different files but both edit `appRules.ts` and `routes.tsx`; run them in order.
