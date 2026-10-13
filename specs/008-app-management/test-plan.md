# Test Plan: App Management

**Feature**: `specs/008-app-management/` | **Branch**: `008-app-management` (from `007-graphemes-words`) | **Date**: 2026-10-13
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the Apps list, the "Apps" navigation entry and the section's wiring (`features/apps`, `src/app`).
- US2: registering and editing apps; schema loaded from the app (contract v2), uploaded, or kept; deleting apps.
- US3: an app's page: facts, schema address and load time, Reload schema, schema viewer and download.
- US4: an app's contents (language filter, "Outdated"), the content page with the **Form** tab generated from the
  schema (react-jsonschema-form) and the **JSON** tab, the browser check before sending, problems on fields.
- US5: Launch.
- The contract v2 API in both implementations: the mock (`src/shared/api/mock/apps.ts`, seed, `fetchSchema`
  stand-in) and the HTTP client (`src/shared/api/http/apps.ts`, decoders, 422 problems in `transport.ts`), plus
  `launchUrl.ts` and `schemaUrl.ts`.

### Out of scope

- The backend (cl-cms-express-api 010): the HTTP client is checked against the fake server only. The orchestrator's
  summary of the finished API was compared by hand and aligned in T018; no live API was called.
- The launched game itself (ftm-cms): only the address the CMS opens is checked.
- Documents above the API's 5 MB body limit (a 413 is shown; the editor isn't tuned for them).

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event       | `src/features/apps/{components,editor}/*.spec.tsx` |
| Domain logic               | Jest (pure functions)                           | `src/features/apps/model/*.spec.ts`, `editor/schemaTools.spec.ts`, `src/shared/api/{launchUrl,schemaUrl}.spec.ts`, `src/shared/lib/fileText.spec.ts` |
| API contract (HTTP)        | Jest + `fakeFetch`                              | `src/shared/api/http/{apps,dto,transport,createHttpApi}.spec.ts` |
| API rules (mock)           | Jest                                            | `src/shared/api/mock/{apps,db,createMockApi}.spec.ts` |
| Accessibility              | `jest-axe` on every new page, form, dialog and tab, and the app-wide route sweep | page specs + `src/app/a11y.spec.tsx` |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build and size             | Vite production build, chunk graph, 150 kB gate | `npm run build`, `npm run size`                  |
| Real browser               | `npm run smoke:prod` (Edge) and a throwaway playwright-core script on a mock-mode production build (§5) | `scripts/smoke-prod.mjs`; results below |

**Environments**: Node 22.23, jsdom (automated); Microsoft Edge (headless, playwright-core) for §5.

## 3. Traceability Matrix

Spec files are under `src/features/apps/` unless a path is given. "AppFormPage.spec" etc. name the colocated spec.

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1-1 | "Apps" in the navigation for every role | `features/auth/model/permissions.spec.ts` → "shows User Management only to admins" (lists Apps for every role); `app/prefetch.spec.ts` → "picks the confirmation dialog and the sections…" | `permissions.ts` | ✅ Pass |
| US1-2 | Table sorted by name; Name, URL, Schema version, Contents, Updated; name links | AppListPage.spec → "lists the apps by name with URL, schema version, contents and last update (scenario 2)", "opens an app from its row" | `AppListPage.tsx` | ✅ Pass |
| US1-3 | "New app" for admins only | AppListPage.spec → "offers "New app" to admins only", "offers no "New app" to %s" | `AppListPage.tsx` | ✅ Pass |
| US1-4 | No apps yet | AppListPage.spec → "says there are no apps yet (scenario 4)" | `AppListPage.tsx` | ✅ Pass |
| US1-5 | Load failure with retry | AppListPage.spec → "shows a load failure with a way to try again (scenario 5)" | `AppListPage.tsx` | ✅ Pass |
| US2-1 | Load from the app by default, address shown; uploaded file's version shown | AppFormPage.spec → "loads the schema from the app by default, saying from where…", "uploads a schema file instead, showing its version before saving"; SchemaFileField.spec → "shows the version a picked schema declares" | `SchemaSourceField.tsx`, `SchemaFileField.tsx` | ✅ Pass |
| US2-2 | File that isn't JSON refused | AppFormPage.spec → "refuses a file that is not JSON…"; appRules.spec → "names the parser's reason…" | `appRules.ts` | ✅ Pass |
| US2-3 | Not an object / no string version refused | AppFormPage.spec → "refuses a file that is not an object / without x-schema-version…"; appRules.spec → "refuses %s" | `appRules.ts` | ✅ Pass |
| US2-4 | Name and URL problems next to the field, nothing sent | AppFormPage.spec → "names the problem next to the field and sends nothing…"; appRules.spec → "name …", "URL …" | `AppFormPage.tsx` | ✅ Pass |
| US2-5 | Upload chosen without a file | AppFormPage.spec → "requires a file when uploading (scenario 5)" | `AppFormPage.tsx` | ✅ Pass |
| US2-6 | Create with name and URL only (or with the file), page opens, version named | AppFormPage.spec → "loads the schema from the app by default…", "uploads a schema file instead…" | `AppFormPage.tsx`, `http/apps.ts` | ✅ Pass |
| US2-7 | 409, 422 `SCHEMA_FETCH_FAILED`, 400 shown | AppFormPage.spec → "shows the server's conflict message", "shows the server's message when the schema can't be loaded…"; http/apps.spec → "passes a 422 SCHEMA_FETCH_FAILED on…" | `AppFormPage.tsx` | ✅ Pass |
| US2-8 | Edit filled, version, three choices | AppFormPage.spec → "is filled from the app, shows its schema version and the three schema choices" | `AppFormPage.tsx` | ✅ Pass |
| US2-9 | Edit: PATCH then reload; upload; keep | AppFormPage.spec → "saves the changes, then reloads the schema from the new URL", "reloads without a PATCH when nothing else changed", "keeps the current schema…", "saves an uploaded schema" | `AppFormPage.tsx` | ✅ Pass |
| US2-10 | Non-admins: not authorized; no Edit/Delete | AppFormPage.spec → "shows %s to %s as not authorized"; AppDetailPage.spec → "offers %s no Edit, Reload schema or Delete"; a11y.spec | `routes.tsx`, `AppDetailPage.tsx` | ✅ Pass |
| US2-11 | Delete with confirmation; cancel; 409 | AppDetailPage.spec → "deletes an app after confirming…", "refuses to delete an app with contents…" | `AppDetailPage.tsx` | ✅ Pass |
| US2-12 | Unknown app: not found | AppFormPage.spec, AppDetailPage.spec → "says when the app doesn't exist" | `AppFormPage.tsx` | ✅ Pass |
| US2-13 | Edit: saved but reload failed, form stays | AppFormPage.spec → "stays open when the changes are saved but the schema can't be loaded" | `AppFormPage.tsx` | ✅ Pass |
| US3-1 | Name, URL (new tab), version, updated | AppDetailPage.spec → "shows the name, URL (opening in a new tab)…" | `AppDetailPage.tsx` | ✅ Pass |
| US3-2 | Read-only, scrollable, labelled schema | SchemaViewer.spec → "shows the schema as indented JSON in a labelled, focusable, read-only region" | `SchemaViewer.tsx` | ✅ Pass |
| US3-3 | Download `<slug>-schema-<version>.json` | SchemaViewer.spec → "downloads the schema as <slug>-schema-<version>.json"; appRules.spec → "schemaFileName" | `SchemaViewer.tsx` | ✅ Pass |
| US3-4 | `schemaUrl`, loaded time / uploaded | AppDetailPage.spec → "shows the name … schema address and source…", "shows when a loaded schema was loaded" | `AppDetailPage.tsx` | ✅ Pass |
| US3-5 | Reload schema (busy, new version, toast) | AppDetailPage.spec → "reloads the schema for admins…", "says so while reloading and ignores a second press" | `AppDetailPage.tsx` | ✅ Pass |
| US3-6 | Reload refused: message; non-admins none | AppDetailPage.spec → "shows the server's message when the reload fails…", "offers %s no Edit, Reload schema or Delete" | `AppDetailPage.tsx` | ✅ Pass |
| US4-1 | Contents table columns | ContentsTable.spec → "lists the app's contents with name, language, schema version, update and actions" | `ContentsTable.tsx` | ✅ Pass |
| US4-2 | Language filter ↔ `?lang=` | ContentsTable.spec → "filters by language into ?lang=, and back to all languages" | `ContentsTable.tsx` | ✅ Pass |
| US4-3 | Opens filtered from `?lang=` | ContentsTable.spec → "opens filtered from ?lang=, saying when that language has none" | `ContentsTable.tsx` | ✅ Pass |
| US4-4 | "Outdated" badge naming versions | ContentsTable.spec → "flags contents validated against another schema version…"; appRules.spec → "flags a content … as outdated" | `ContentsTable.tsx` | ✅ Pass |
| US4-5 | No contents | ContentsTable.spec → "says when the app has no contents", "opens filtered from ?lang=…" | `ContentsTable.tsx` | ✅ Pass |
| US4-6 | Editors: New (with filter), Edit, Delete; contributors View | ContentsTable.spec → "offers editors New content (carrying the filter), Edit and Delete", "offers contributors View only" | `ContentsTable.tsx` | ✅ Pass |
| US4-7 | Name, Language, Form/JSON tabs, filled | ContentFormPage.spec → "fills an edited content: name, language, the Form tab and the JSON tab" | `ContentFormPage.tsx`, `DocumentEditor.tsx` | ✅ Pass |
| US4-8 | Load from file | ContentFormPage.spec → "loads a file's text into the JSON tab without sending anything" | `JsonDocumentField.tsx` | ✅ Pass |
| US4-9 | Name, language, invalid JSON refused | ContentFormPage.spec → "names an empty name / no language / text that isn't JSON and sends nothing"; contentRules.spec, documentText.spec | `ContentFormPage.tsx` | ✅ Pass |
| US4-10 | Create opens the app; save confirms | ContentFormPage.spec → "creates a content and opens the app's page", "saves an existing content edited in the Form tab, and confirms" | `ContentFormPage.tsx` | ✅ Pass |
| US4-11 | Server 422 listed and on fields; other refusals | ContentFormPage.spec → "lists the server's 422 problems and shows them on their fields", "shows other refusals' messages…"; ValidationIssues.spec; http/transport.spec → 422 tests | `ContentFormPage.tsx`, `transport.ts` | ✅ Pass |
| US4-12 | Delete content with confirmation | ContentsTable.spec → "deletes a content after confirming; cancelling keeps it"; ContentFormPage.spec → "deletes after confirming…" | `ContentsTable.tsx` | ✅ Pass |
| US4-13 | Contributors read-only; `/contents/new` not authorized | ContentFormPage.spec → "is read-only for contributors", "shows contributors not authorized on /apps/:id/contents/new" | `ContentFormPage.tsx`, `routes.tsx` | ✅ Pass |
| US4-14 | Unknown content: not found | ContentFormPage.spec → "says when the content doesn't exist, linking back to the app" | `ContentFormPage.tsx` | ✅ Pass |
| US4-15 | Form generated from the schema (labels, help, controls) | editor/DocumentForm.spec → "generates fields from the schema, labelled by title with the description as help", "opens a level as its own form, with selects for enums" | `DocumentForm.tsx` | ✅ Pass |
| US4-16 | Add, remove, move, collapse; object items start closed | DocumentForm.spec → "adds, moves and removes levels", "adds, moves and removes items of nested arrays, which start closed", "keeps a level open across a move"; templates.spec | `CollectionField.tsx`, `templates.tsx` | ✅ Pass |
| US4-17 | Tabs carry the document; invalid JSON stays | ContentFormPage.spec → "carries changes between the tabs, and keeps invalid JSON on the JSON tab" | `DocumentEditor.tsx` | ✅ Pass |
| US4-18 | New content from the schema's defaults | ContentFormPage.spec → "starts a new content from the schema's defaults, in the filter's language"; schemaTools.spec → "schemaDefaults" | `schemaTools.ts` | ✅ Pass |
| US4-19 | Browser check: nothing sent, listed, on fields, counted | ContentFormPage.spec → "checks the document in the browser…", "checks a document typed on the JSON tab as well"; DocumentForm.spec → "shows problems on their fields, and counts them on a closed level"; documentIssues.spec | `ContentFormPage.tsx`, `documentIssues.ts` | ✅ Pass |
| US4-20 | Full FTM document stays responsive | DocumentForm.spec → "stays usable with a full FTM-sized document: only headers exist and a change touches one level"; §5 browser timings | `CollectionField.tsx` | ✅ Pass |
| US4-21 | Contributors: Form and JSON read-only | DocumentForm.spec → "is read-only for contributors"; ContentFormPage.spec → "is read-only for contributors" | `DocumentForm.tsx` | ✅ Pass |
| US5-1 | Launch opens a new tab, noopener, with the content's `publicUrl` | ContentsTable.spec → "launches the app with the content in a new tab without a reference back, for %s", "launches with the content's publicUrl as the API gave it…"; launchUrl.spec → "sets content=<publicUrl>…"; http/apps.spec → "reads each content's publicUrl…" | `ContentsTable.tsx`, `launchUrl.ts` | ✅ Pass |
| US5-2 | Existing parameters kept | ContentsTable.spec → "keeps the app URL's query when launching"; launchUrl.spec → "keeps the existing parameters", "replaces an existing content parameter" | `launchUrl.ts` | ✅ Pass |
| US5-3 | Hash kept at the end | ContentsTable.spec → "launches with the content's publicUrl as the API gave it, keeping the app URL's hash"; launchUrl.spec → "keeps the hash at the end" | `launchUrl.ts` | ✅ Pass |
| FR-011 | Mock rules and seed; contract v2 | mock/apps.spec (all), db.spec (seed), schemaUrl.spec; http/apps.spec, dto.spec, createHttpApi.spec | `mock/apps.ts`, `http/apps.ts` | ✅ Pass |
| FR-012 | Lazy, nothing at start-up | `npm run size` (chunk graph; editor in its own lazy chunk); app/startup.spec | `lazyPages.ts`, `ContentFormPage.tsx` | ✅ Pass |
| FR-013 | Accessibility | every page spec's "has no axe violations"; a11y.spec → Apps routes for each role, forms, not-authorized screens, "a content's JSON tab and an opened level" | n/a | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| A second, invalid schema file replaces the first's version | AppFormPage.spec → "replaces a valid file's version with a second, invalid file's problem" | ✅ |
| Large documents stay responsive | DocumentForm.spec (150 and 600 levels); ContentFormPage.spec (600 levels pasted and loaded); §5 (up to 900 levels / 3.8 MB indented in Edge) | ✅ |
| Root problems listed as `(document)` | contentRules.spec → "formats … as a path: message line"; ValidationIssues.spec | ✅ |
| Unknown `?lang=` code kept | ContentsTable.spec → "keeps an unknown ?lang= code as an option" | ✅ |
| Content of a deleted language shows its code | ContentsTable.spec → "shows a deleted language by its code" | ✅ |
| Saves/deletes in flight ignore a second press | AppFormPage.spec, ContentFormPage.spec → "ignores a second press while saving"; AppDetailPage.spec (reload) | ✅ |
| URL changed on edit: schema loaded from the new URL | AppFormPage.spec → "saves the changes, then reloads the schema from the new URL" | ✅ |
| Schema that can't compile in the browser | ContentFormPage.spec → "sends unchecked, saying so, when the schema can't be compiled in the browser"; schemaTools.spec | ✅ |
| Server problem whose path leads nowhere: listed only | documentIssues.spec → "leads nowhere for %s"; ContentFormPage.spec (`/Levels/9`) | ✅ |
| Problem in a closed level counted on its header | DocumentForm.spec, ContentFormPage.spec | ✅ |
| Root that isn't an object | DocumentForm.spec → "renders a document whose root isn't an object as one form"; schemaTools.spec | ✅ |
| Two schemas with the same `$id` / a reloaded schema | schemaTools.spec → "compiles each schema object on its own, even when two share an $id", "drops $id, so a reloaded schema with the same $id isn't validated against the stale one" | ✅ |
| Outdated content can't be saved (even renamed) until it matches | ContentFormPage.spec → "explains that an outdated content must match the app's current schema, even to be renamed" | ✅ |
| 413 (document over 5 MB) | ContentFormPage.spec → "says when the document is too large for the server (413)" | ✅ |
| 422 lists at most 50 problems | mock/apps.spec → "lists at most 50 problems…" | ✅ |
| Decoders reject missing `schemaUrl`, bad `schemaFetchedAt`; read `publicUrl` | dto.spec → "rejects %s (spec 008)", "reads apps and contents…"; http/apps.spec | ✅ |
| Schema address of a file URL, userinfo dropped; URL with credentials refused (amended §4) | schemaUrl.spec; appRules.spec; AppFormPage.spec → "shows the schema address of an app URL that names a file…", "names the problem…"; mock/apps.spec | ✅ |
| Field problems cleared when the document is replaced | ContentFormPage.spec → "clears the problems shown on fields once %s replaces the document" | ✅ |
| Problems of a save from the JSON tab (browser check or server 422) show on fields after switching to Form | ContentFormPage.spec → "shows the browser check's problems on fields after saving from the JSON tab", "shows a server 422 on fields after saving %s from the JSON tab" (T030) | ✅ |
| Malformed id (API 400) shown as not found | AppDetailPage.spec, AppFormPage.spec, ContentFormPage.spec → "treats the API's 400 for a malformed … id as not found" | ✅ |
| Language selects named apart from the header's picker | a11y.spec → "names every language select on %s distinctly…" | ✅ |
| Extra property in the API's words | schemaTools.spec, mock/apps.spec (`must NOT have additional property "x"`) | ✅ |

## 5. Manual & Exploratory Checklist

- [x] Real browser, production build: `npm run smoke:prod` passes (Edge: sign-in, shell, prefetch, no uncaught errors).
- [x] Content editor in Edge (headless, mock-mode production build, throwaway playwright-core script): the full FTM
  English document (150 levels; 0.66 MB as stored, 0.26 MB compact) loaded with Load from file in 184 ms; switching
  to Form 110 ms; 10 keystrokes in level 75: 102 ms; 10 in the title: 70 ms; to JSON: 463 ms; back to Form: 93 ms;
  browser check + create: 64 ms. A 450-level document (1.9 MB indented, 0.79 MB compact): load 568 ms, to Form
  226 ms, 10 keystrokes 135 ms, to JSON 1.4 s, create 133 ms. No page errors.
- [x] Larger documents in Edge (QA round 1, T026; same script; Apps section with the API seed's ids): 900 levels,
  1.58 MB compact / 3.8 MB indented. Load from file into the JSON tab 2.0 s; a simulated paste (one input event)
  1.2 s; JSON → Form 0.40 s (after the paste, 1.4 s); 10 keystrokes in level 75: 164–167 ms; 10 in the title:
  110–117 ms; Form → JSON 2.7 s; JSON → Form 0.36 s; browser check + create 0.17 s. No page errors.
- [x] Automated ~1.7 MB cases (600 levels, 1.66 MB indented, generated in the tests): `DocumentForm.spec` → "stays
  usable with a ~1.7 MB document (600 levels)…" (600 closed headers, no fields, one level re-processed) and
  `ContentFormPage.spec` → "takes a ~1.7 MB document pasted / loaded from a file into the JSON tab, shows it in the
  Form and saves it". The three run in about 20 s together in jsdom.
- [ ] Keyboard-only pass over the Apps pages and the Form tab (focus order through collapsible items) — automated
  role/name checks only so far.
- [ ] Screen reader pass (NVDA) on the Form tab's generated fields and error messages.
- [ ] Responsive layout at 360 px (the contents table's actions column and the Form tab's item buttons).
- [ ] End to end against cl-cms-express-api 010 in HTTP mode, and a launch of the seeded content into ftm-cms.

## 6. Results

### Latest `npm run verify`

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint, 0 warnings |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅ 2304/2304 tests, 130 suites |  |
| build       | ✅      | Apps section chunk 7.2 kB gzip; document editor chunk 163 kB gzip (lazy) |
| size        | ✅ 135.72 kB initial JS (budget 150 kB) | was 134.68 kB before the feature: +1.0 kB for the section's routes, nav entry and the router hooks it uses; chunk graph sound (62 chunks) |

### Coverage (`npm run test:coverage`, the feature's files)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| `src/features/apps/`, `src/shared/api/{mock,http}/apps.ts`, `launchUrl.ts`, `schemaUrl.ts`, `src/shared/lib/fileText.ts` | 96.90% | 90.36% | 97.89% | 98.51% |

## 7. Known Gaps & Risks

- SC-005 says the section adds nothing to start-up JS; it adds about 1.1 kB (route table, nav entry, React Router's
  search-params hook now shared). Within the 150 kB budget.
- Settled in QA round 1 (T020): launches use the API's `publicUrl`; the client no longer builds public addresses.
- Commit ce9ec70 (T024) fails `npm run typecheck` (its tests pass); T028 (8cbe84b) fixes it. Every other commit passes
  `npm run verify`.
- "Load from the app" on edit is two requests (PATCH, then reload); a failed reload leaves the name/URL saved, which
  the form says (research R17; reported as a contract question).
- Mock mode: launched apps can fetch only the seeded English content (it has the API seed's id) and only with a local
  API running; the mock's schema loading always serves the seeded FTM schema (`.invalid` hosts fail).
- rjsf renders an object's form data with the schema's key order, so opening and saving a content can reorder its
  keys (values unchanged).

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | cms-app-dev (Claude) | 2026-10-13 | Ready for QA |
| Reviewer  |      |      |          |
