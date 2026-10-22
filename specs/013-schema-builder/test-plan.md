# Test Plan: CMS Schema Builder

**Feature**: `specs/013-schema-builder/` | **Branch**: `013-schema-builder` | **Date**: 2026-10-23
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md) |
**Contract**: [v5.1](./contracts/schema-builder-contract.md)
**Status**: Ready for sign-off (automated, and run end to end against cl-cms-express-api 017 by QA; the other manual
checks in §5 are still open)

> Generated when all tasks in `tasks.md` were complete (T001–T039); updated for contract v5.1 after T040–T042 and for the end-to-end run after T043–T044. Test names are quoted as written in the specs;
> paths are under `src/`.

## 1. Scope

### In scope

- US1: the schema builder (tree, every node type and option, keyboard reorder, named definitions, raw fragments,
  live server check, problems at rows and in a summary, live preview, unsaved-edits guard).
- US2: version suggestion and save (every 409/422), versions list and version page.
- US3: import by upload or one-time fetch from the app URL, needs-import prompts.
- US4: app pages on versions: New app with the builder, edit by name and URL only, no Reload schema, list marker;
  apps without a schema (contract v5.1 §10, `SCHEMA_MISSING`).
- US5: strict `x-cms-ref` reference pickers and their refusals.
- US6: content flags, outdated references and Re-resolve, Launch guard.
- US7: "Used in" on grapheme and word pages, refused deletes.
- US8: readiness, activation, switch back, activation history.
- US9: content versions per schema version: switcher, prepare/create, rename-only, history, refusals.
- The HTTP client for contract v5.1 §8 and the in-browser mock (shape, checks, guardrails, compiler, importer,
  versioning, references, content versions, activation, usages, seed).
- The dev server ports (5712, proxy to 5713).

### Out of scope

- Everything in the spec's Out of Scope (drag-and-drop, bulk re-resolve, restoring a content version in place, side by
  side comparison, editing raw JSON, the resolved public document, the public content and image routes).
- The real API (cl-cms-express-api 017): its own test plan covers the server; this feature is tested against the mock
  and against the HTTP client with a stubbed `fetch`. A run of the SPA against the 017 API is listed in §7.

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| Behavior (pages, builder, dialogs) | Jest + React Testing Library + user-event, `jest-axe` | `features/apps/{builder,components,versions,editor}/*.spec.tsx`, `features/graphemes/…`, `features/words/…`, `shared/ui/usage-list.spec.tsx` |
| Domain logic | Jest over pure functions | `features/apps/model/**/*.spec.ts` (definition tree, rows, refs, flags, rules) |
| Mock server rules | Jest over the mock API | `shared/api/mock/**/*.spec.ts` (`schema/` compiler, importer, checks, versioning, references; `schemas`, `contentVersions`, `usages`, `seedApps`, `apps`) |
| HTTP client | Jest with a stubbed `fetch` | `shared/api/http/*.spec.ts` (routes, bodies, decoders, error codes and details) |
| Accessibility (every route) | `jest-axe` over each route | `app/a11y.spec.tsx` (builder, versions list, version page) |
| Static analysis, build, size | oxlint, `tsc -b` (strict), Vite build, chunk graph + 150 kB gate | `npm run verify` |
| Manual / exploratory | Browser, [quickstart.md](./quickstart.md) | §5 |

**Environments**: Node 22 (`node:22-bookworm-slim` container, WSL2, `CI=true` → 2 Jest workers), jsdom.

## 3. Traceability Matrix

"US1-3" = User Story 1, acceptance scenario 3. Test files are named by the component or module they test.

### US1 - Design a schema in the builder

| AC | Acceptance criterion | Spec file → test | Status |
| -- | -------------------- | ---------------- | ------ |
| US1-1 | Opens the latest version's definition as a tree, revision, active or not, version field, check status, preview | `SchemaBuilderPage.spec.tsx` → "opens the latest version’s definition as a tree and says which revision it is (scenario 1)", "opens the latest revision even when it is not active, and an older one with ?from=N"; `SchemaBuilder.spec.tsx` → "shows the root fields, then the named definitions, as rows (scenario 1)" | ✅ |
| US1-2 | Every type except raw; each type shows exactly its options | `NodeEditor.spec.tsx` → "offers every type except the imported fragment", "edits a text field’s lengths, pattern, default and picker hint…", "keeps a number being typed as a draft and refuses a fraction for a whole number", "sets a yes/no default", "edits a choice list…", "edits a list’s item counts and a map…", "edits a union’s 2–4 option types…", "edits a reference’s kinds in any non-empty combination", "uses a named definition with a picker hint…"; `nodes.spec.ts` → "offers every type except raw, each with valid defaults" | ✅ |
| US1-3 | Key kept exactly as typed; required, title, description editable | `SchemaBuilder.spec.tsx` → "keeps a key exactly as typed, with spaces and capitals, and edits required, title and description (scenario 3)" | ✅ |
| US1-4 | Move up/down, Indent/Outdent, disabled when not applicable, focus kept | `SchemaBuilder.spec.tsx` → "moves a field with the keyboard, keeping focus on the used button on the moved row (scenario 4)", "indents a field into the object above and outdents it back, focus kept (scenario 4; Clarifications)"; `tree.spec.ts` → "moves the same field object up and down…", "indents into the field above…", "outdents a field to just after its enclosing field…" | ✅ |
| US1-5 | Add, rename (with every reference), delete definitions; edit their node | `NodeEditor.spec.tsx` → "adds a definition and selects its row", "renames a definition and every use of it, refusing an invalid or taken name", "deletes a definition, keeping its uses (the server reports them)"; `tree.spec.ts` → "adds, renames (with every ref) and deletes named definitions, keeping their order" | ✅ |
| US1-6 | Raw fragment read-only, deletable, replaceable by a modelled type | `SchemaBuilder.spec.tsx` → "shows an imported raw fragment read-only and lets it be deleted (scenario 6)"; `NodeEditor.spec.tsx` → "is replaced by a modelled node when a type is chosen"; `nodes.spec.ts` → "replaces a raw fragment with a modelled node" | ✅ |
| US1-7 | Debounced server check; problems at rows and in a summary; summary selects row; strong warnings prominent; "Checking…", no stale problems | `SchemaBuilderPage.spec.tsx` → "shows the server’s FTM 2.1.0 warnings at their rows and in the summary, strong ones marked (scenarios 7, 8; SC-002)", "selects a problem’s row from the summary…", "says "Checking…" after an edit until its check answers, and refuses depth 9 (scenarios 7, 8; SC-003)"; `useSchemaCheck.spec.tsx` → "checks only after a pause, once for a burst of edits…", "ignores an answer that arrives after a newer edit…" | ✅ |
| US1-8 | `NESTING_DEEP`, stronger `NESTED_OBJECT_LISTS`, `DEPTH_EXCEEDED` disables Save | `SchemaBuilderPage.spec.tsx` (the two scenario 7/8 cases above); `checks.spec.ts` → "reports the FTM 2.1.0 import with exactly the contract’s warnings and no error (§3.2)", "refuses a container at depth 9 (DEPTH_EXCEEDED) and allows depth 8 with warnings" | ✅ |
| US1-9 | Live preview from the compiled authoring schema, follows edits | `SchemaBuilderPage.spec.tsx` → "previews the content form from the latest check and follows the edits (scenario 9)" | ✅ |
| US1-10 | Failed check: status with Retry, Save disabled | `SchemaBuilderPage.spec.tsx` → "says when the check fails, with Retry (scenario 10)"; `useSchemaCheck.spec.tsx` → "reports a failure and checks again on retry" | ✅ |
| US1-11 | Builder admin only; versions readable by anyone signed in | `AppDetailPage.spec.tsx` → "links admins to the edit form and to the schema builder (spec 013, US1 scenario 11)"; `SchemaVersionsPage.spec.tsx` → "offers contributors no builder"; route behind `RequireRole requires="admin"` (`app/routes.tsx`), checked by `a11y.spec.tsx` per role | ✅ |
| US1-12 | Leaving with unsaved edits asks first | `SchemaBuilderPage.spec.tsx` → "asks before leaving with unsaved edits (US1 scenario 12)" | ✅ |

### US2 - Versions

| AC | Acceptance criterion | Spec file → test | Status |
| -- | -------------------- | ---------------- | ------ |
| US2-1 | Suggested version pre-filled, bump shown, changes listed, a change selects its row | `SchemaBuilderPage.spec.tsx` → "pre-fills the suggested version, shows the bump and lists breaking changes at their rows (scenario 1)"; `versioning.spec.ts` (every breaking and additive code, patch, none, initial) | ✅ |
| US2-2 | Typed version kept; "Use suggested X" | `SchemaBuilderPage.spec.tsx` → "keeps a typed version and offers the suggestion in one action (scenario 2)" | ✅ |
| US2-3 | Save with `baseRevision`; "not active" with link (unless first version); starts from it | `SchemaBuilderPage.spec.tsx` → "saves with the latest revision as base and says the version is not active yet (scenario 3)"; `schemas.spec.ts` (mock) → "activates an app’s first version when it is saved…"; `http/schemas.spec.ts` → "saves with POST …/schema/versions {definition, baseRevision, importedFrom?}" | ✅ |
| US2-4 | 200 no-op says nothing changed | `SchemaBuilderPage.spec.tsx` → "says nothing changed when the definition and version equal the latest (scenario 4)" | ✅ |
| US2-5 | `SCHEMA_VERSION_TAKEN` / `SCHEMA_VERSION_NOT_GREATER` explained, suggestion in one action | `SchemaBuilderPage.spec.tsx` → "explains a taken version and a version not greater than the latest, offering the suggestion (scenario 5)"; `schemaErrors.spec.ts` → "reads the three conflicts with their details" | ✅ |
| US2-6 | `SCHEMA_REVISION_CONFLICT`: Keep my edits / Load revision N | `SchemaBuilderPage.spec.tsx` → "offers "Keep my edits" or "Load revision N" when another admin saved meanwhile (scenario 6)", "loads the other admin’s revision after confirming, discarding the edits (scenario 6)" | ✅ |
| US2-7 | 422 `SCHEMA_DEFINITION_INVALID` shown like a check, its suggestion used | `SchemaBuilderPage.spec.tsx` → "shows the errors of a refused definition (422) like a check’s (scenario 7)"; `schemaErrors.spec.ts` → "reads a 422 SCHEMA_DEFINITION_INVALID with its problems and suggestion" | ✅ |
| US2-8 | Understated bump warned next to the version, save allowed | `SchemaBuilderPage.spec.tsx` → "saves a version that understates the change, its warning shown next to the version (scenario 8)" (T039); `versioning.spec.ts` → "warns when a greater version bumps less than suggested (SCHEMA_VERSION_UNDERSTATES_CHANGE)" | ✅ |
| US2-9 | Versions list: newest first, facts, counts, Active/Latest badges | `SchemaVersionsPage.spec.tsx` → "lists every version newest first with revision, version, source, author, content counts and badges" | ✅ |
| US2-10 | Version page: facts, warnings, changes, read-only tree, both compiled schemas | `SchemaVersionPage.spec.tsx` → "shows the version’s facts, its changes and warnings, the read-only tree and both compiled schemas", "shows the saved warnings of the FTM import" | ✅ |
| US2-11 | "Start from revision N": that tree, compared with and saved on the latest | `SchemaVersionPage.spec.tsx` → "lets admins start the builder from this revision"; `SchemaBuilderPage.spec.tsx` → "starts from an older revision with ?from=N and still saves with the latest revision as base (scenario 11)" (T039) | ✅ |

### US3 - Import

| AC | Acceptance criterion | Spec file → test | Status |
| -- | -------------------- | ---------------- | ------ |
| US3-1 | Upload → import endpoint → builder with its problems; nothing saved | `ImportDialog.spec.tsx` → "imports an uploaded file into the builder and saves it with importedFrom (scenarios 1, 5)", "lists the import’s own notes, such as dropped annotations and fragments kept as is (scenario 1)"; `importer.spec.ts` (mapping, `IMPORTED_AS_RAW`, dropped annotations) | ✅ |
| US3-2 | Fetch once from the app URL, address shown first | `ImportDialog.spec.tsx` → "fetches the schema once from the app URL, showing the address first (scenarios 2, 5)" | ✅ |
| US3-3 | Confirm before replacing unsaved edits | `ImportDialog.spec.tsx` → "asks before replacing unsaved edits, and keeps them when cancelled (scenario 3)" | ✅ |
| US3-4 | Browser refusal (not JSON / not an object); server refusal keeps the definition | `ImportDialog.spec.tsx` → "refuses a file that %s in the browser (scenario 4)" (isn’t JSON, isn’t an object), "shows the server’s refusal and keeps the builder’s definition (scenario 4)"; `schemas.spec.ts` (mock) → "answers 422 SCHEMA_FETCH_FAILED when the app’s schema cannot be fetched"; `importer.spec.ts` → "refuses what it cannot import (422 IMPORT_FAILED)" | ✅ |
| US3-5 | Save carries `importedFrom` (with the URL for the app-URL import) | `ImportDialog.spec.tsx` (scenarios 1, 5 and 2, 5 above) | ✅ |
| US3-6 | `needs-import`: page and builder say so with reasons, offer Import | `ImportDialog.spec.tsx` → "says an app needs an import, with the server’s reasons, and offers Import (scenario 6)"; `AppDetailPage.spec.tsx` → "prompts admins to import for an app that needs an import, with the reasons (spec 013, US3 scenario 6)" | ✅ |

### US4 - App pages

| AC | Acceptance criterion | Spec file → test | Status |
| -- | -------------------- | ---------------- | ------ |
| US4-1 | New app: name, URL, builder from empty 1.0.0; Create sends name, URL, definition; 422 in the builder | `AppFormPage.spec.tsx` → "designs the schema in the builder from an empty document, 1.0.0, and creates the app with it", "shows the server’s problems in the builder when it refuses the schema (422), creating nothing"; `http/apps.spec.ts` → "creates with POST /api/apps {name, url, definition}, passing 409 and 422 on (contract v5 §8.2)"; `mock/apps.spec.ts` → "never loads a schema from the app URL when an app is created or edited (spec 013, US4)" (T038) | ✅ |
| US4-2 | App page: active version and revision, latest when it differs, links; no Reload schema | `AppDetailPage.spec.tsx` → "shows the name, URL (opening in a new tab), the active schema version and revision, and last update (…US4 scenario 2)", "says when the latest revision is saved but not active (spec 013, US4 scenario 2)" | ✅ |
| US4-3 | Edit sends only name and URL; no schema in the form | `AppFormPage.spec.tsx` → "is filled from the app and has no schema in it", "sends only the changed fields (scenario 9)"; `http/apps.spec.ts` → "patches only the fields given with PATCH /api/apps/{id}"; `mock/apps.spec.ts` → "updates the name and URL only; the schema and its versions are untouched" | ✅ |
| US4-4 | App list marks an app that needs an import | `AppListPage.spec.tsx` → "lists the apps by name with URL, schema version, contents and last update (scenario 2)" (asserts "Needs import" on Word Garden) | ✅ |

### Contract v5.1 follow-ups (T040, T041)

| Item | Requirement (contract v5.1) | Spec file → test | Status |
| ---- | --------------------------- | ---------------- | ------ |
| v5.1-16 | `POST /api/apps {name, url}`: no schema, nothing fetched, `needs-import` + `SCHEMA_MISSING`; content writes 422 `SCHEMA_REVISION_UNKNOWN` `{ schemaRevision: null }` | `http/apps.spec.ts` → "creates an app without a schema with POST /api/apps {name, url} (contract v5.1 change 16)"; `mock/apps.spec.ts` → "creates an app without a schema from {name, url}: needs-import with SCHEMA_MISSING, nothing fetched (contract v5.1)" | ✅ |
| v5.1 §10 | App page: no schema yet, "Build the first version" and "Import a JSON Schema" (admins); others told an admin has to | `AppDetailPage.spec.tsx` → "offers admins to build or import the first version of an app without a schema (contract v5.1 §10)" (with axe), "tells editors that an admin has to give an app without a schema its first version" | ✅ |
| v5.1 §10 | Builder: the same note with Import; `?import=1` opens Import | `SchemaBuilderPage.spec.tsx` → "says an app without a schema has none yet, starts empty and offers Import (contract v5.1 §10)", "opens Import at once from ?import=1" | ✅ |
| v5.1 §8.2 | A content save to such an app is explained | `ContentFormPage.spec.tsx` → "explains that an app without a schema takes no content until it has a first version (422 SCHEMA_REVISION_UNKNOWN, contract v5.1)" | ✅ |
| §7.2 | 409 `REFERENCED` readable on grapheme, sound and word pages | `GraphemeDetailPage.spec.tsx` (US7-3 cases); `WordDetailPage.spec.tsx` → "explains a delete refused because contents reference the word (409 REFERENCED, scenario 3)" | ✅ |
| v5.1-19 | One reason per outdated reference, `missing`/`wrong-language` before `snapshot-stale` | `references.spec.ts` → "gives a gone or moved target its own reason before snapshot-stale (contract v5.1 §9)" | ✅ |
| v5.1-19 | Adoption records unresolvable references (empty fingerprint), no re-validation | `contentVersions.spec.ts` → "adopts an unversioned content without re-validating it, recording references it cannot resolve (contract v5.1 §8.3.4)" | ✅ |
| v5.1-19 | One blocking entry per content, `missing-version` wins | `schemas.spec.ts` (mock) → "reports readiness: …" (the mock already listed each content once) | ✅ |
| v5.1-17 | Deprecated create/patch/reload answer 422 `IMPORT_FAILED` / `SCHEMA_DEFINITION_INVALID` | Not used by the SPA (T028 removed those calls); no client change | n/a |

### US5 - Strict reference picker

| AC | Acceptance criterion | Spec file → test | Status |
| -- | -------------------- | ---------------- | ------ |
| US5-1 | One picker, the language's items of its kinds, writes `{ type, id }` | `CmsRefField.spec.tsx` → "is one picker per reference, offering only the language’s items of its kinds, and writes { type, id } (scenario 1)" | ✅ |
| US5-2 | Filtering, never free text | `CmsRefField.spec.tsx` → "never keeps free text: leaving with text that matches nothing keeps the previous value (scenario 2)" | ✅ |
| US5-3 | Sound label `c — /k/`; play a chosen recording | `CmsRefField.spec.tsx` → "groups graphemes and words, and labels sounds "<grapheme> — <phoneme>" (scenario 3)", "offers Play for a chosen sound with a recording" | ✅ |
| US5-4 | Saved reference shows its label; unknown flagged | `CmsRefField.spec.tsx` → "shows a saved reference’s label, and flags one the language doesn’t have (scenario 4)" | ✅ |
| US5-5 | Disabled without a language; contributors read-only | `CmsRefField.spec.tsx` → "is disabled until a content language is chosen; contributors see the chosen label read-only (scenario 5)" | ✅ |
| US5-6 | `REFERENCE_NOT_FOUND` / `REFERENCE_WRONG_LANGUAGE` explained on the field and in the list | `CmsRefField.spec.tsx` → "shows a refused reference’s code explained on its field (scenario 6)"; `ValidationIssues.spec.tsx` → "explains reference codes in the list (spec 013, US5 scenario 6)"; `contentRules.spec.ts` → "explains REFERENCE_NOT_FOUND and REFERENCE_WRONG_LANGUAGE…" | ✅ |
| US5-7 | `x-cms-source` fields unchanged | `CmsRefField.spec.tsx` → "keeps x-cms-source fields as free-text pickers (scenario 7)"; `CmsPickerWidget.spec.tsx` (spec 009 cases, all passing) | ✅ |
| US5-8 | Browser check accepts `x-cms-ref` | `CmsRefField.spec.tsx` → "is accepted by the browser check, which registers x-cms-ref (scenario 8)" | ✅ |
| US5-9 | A non-active revision's version uses that revision's form and saves its `schemaRevision` | `ContentVersionSwitcher.spec.tsx` → "opens another revision’s version with that revision’s form, and saves to it based on the shown version" | ✅ |

### US6 - Flags, re-resolve and launch

| AC | Acceptance criterion | Spec file → test | Status |
| -- | -------------------- | ---------------- | ------ |
| US6-1 | Badges: Schema outdated, References outdated, Edited by the previous release, public status | `ContentsTable.spec.tsx` → "shows the server’s flags as badges and disables Launch when the app would get nothing (spec 013, US6 scenarios 1, 5)", "flags the served version’s outdated references once their schema version is active (US6 scenario 1)", "marks a legacy content and one edited by the previous release (US6 scenario 1)"; `contentFlags.spec.ts` → "names each flag, the public status first" | ✅ |
| US6-2 | Shown version not for the active schema version: says which is active, offers create/open | `ContentVersionStatus.spec.tsx` → "says a shown version is not for the active schema version, and opens the active one (scenario 2)", "offers editors "Create version for" the active schema version when the content has none" | ✅ |
| US6-3 | Outdated references listed with path, kind, reason in words | `ContentVersionStatus.spec.tsx` → "lists the shown version’s outdated references in words, and re-resolves that revision (scenarios 3, 4)"; `references.spec.ts` (every reason) | ✅ |
| US6-4 | Re-resolve the shown revision; refreshed; 422 issues; not for contributors; no bulk | `ContentVersionStatus.spec.tsx` → (scenarios 3, 4 above), "shows the issues of a refused re-resolve and keeps the flag (edge case)", "offers contributors no Re-resolve" | ✅ |
| US6-5 | Launch disabled for `missing-version` / `not-resolved`, else opens the public URL | `ContentsTable.spec.tsx` → (scenarios 1, 5 above), "launches with the content’s publicUrl as the API gave it…"; `contentFlags.spec.ts` → "blocks Launch only when the app would get a 409" | ✅ |

### US7 - Usage on phonics pages

| AC | Acceptance criterion | Spec file → test | Status |
| -- | -------------------- | ---------------- | ------ |
| US7-1 | Grapheme "Used in": each live content version, schema version, active, link, paths; "Not used" | `GraphemeDetailPage.spec.tsx` → "lists each content version using a grapheme or its sounds, linked at its schema version (scenario 1)"; `usage-list.spec.tsx` → "lists one entry per content version: linked at its revision, its schema version, active or not, and what each reference names", "says when nothing uses the item…"; `usages.spec.ts` (inactive versions included) | ✅ |
| US7-2 | Word "Used in" the same way | `WordDetailPage.spec.tsx` → "says "Not used" for an item no content references (scenarios 1, 2)"; `usages.spec.ts` → "lists a sound’s usages (the sound or its grapheme) and a word’s (none in the seed)"; shared `UsageList` (`usage-list.spec.tsx`) | ✅ |
| US7-3 | 409 `REFERENCED`: count and where; a sound's usages loaded | `GraphemeDetailPage.spec.tsx` → "explains a refused grapheme delete with the count, and moves focus to the list (scenario 3)", "explains a refused sound removal and lists the sound’s usages under it (scenario 3)"; `usages.spec.ts` → "refuses deleting a referenced grapheme or sound with 409 REFERENCED and the content count", "refuses deleting a word a content references"; `schemaErrors.spec.ts` → "reads how many contents use an item from a 409 REFERENCED (contract §7.2)" | ✅ |
| US7-4 | Deleting a referenced item's audio or image still allowed | `GraphemeDetailPage.spec.tsx` → "still allows deleting a referenced item’s audio (scenario 4)" | ✅ |

### US8 - Activation

| AC | Acceptance criterion | Spec file → test | Status |
| -- | -------------------- | ---------------- | ------ |
| US8-1 | Readiness: ready, or blocking contents with reasons, linked | `ActivationPanel.spec.tsx` → "lists what blocks activating a version, each content linked, and disables Activate (scenario 1)"; `schemas.spec.ts` (mock) → "reports readiness: contents without a version for the revision, or edited by the previous release, block it (§8.1a)" | ✅ |
| US8-2 | Activate after confirming; page and list say so | `ActivationPanel.spec.tsx` → "activates a ready version after confirming; the page then says it is active (scenario 2)"; `schemas.spec.ts` (mock) → "activates a ready version: the app’s schema and every content switch, and it is recorded; switching back works" | ✅ |
| US8-3 | 409 `ACTIVATION_BLOCKED` list shown, nothing changed | `ActivationPanel.spec.tsx` → "shows the server’s blocking list when it refuses (409 ACTIVATION_BLOCKED, scenario 3)"; `schemas.spec.ts` (mock) → "refuses a blocked activation with 409 ACTIVATION_BLOCKED, changing nothing" | ✅ |
| US8-4 | Switch back to an older version | `ActivationPanel.spec.tsx` → "switches back to an older version the same way (scenario 4)" | ✅ |
| US8-5 | Activation history newest first | `ActivationHistory.spec.tsx` → "lists each activation newest first: revision, version, previous revision, who and when" | ✅ |
| US8-6 | Editors and contributors: readable, no Activate | `ActivationPanel.spec.tsx` → "shows editors the readiness but no Activate (scenario 6)" | ✅ |

### US9 - Content versions

| AC | Acceptance criterion | Spec file → test | Status |
| -- | -------------------- | ---------------- | ------ |
| US9-1 | Switcher lists live versions (active, flags) and opens one | `ContentVersionSwitcher.spec.tsx` → "lists the content’s live versions, the active one marked and flags shown, and shows the served one first", "opens another revision’s version with that revision’s form…" | ✅ |
| US9-2 | "Create version for X": server-prepared copy, issues at fields, nothing stored | `ContentVersionHistory.spec.tsx` → "prepares a copy for the schema version, opens its form with the issues, and stores nothing yet (scenario 2)"; `contentVersions.spec.ts` → "prepares a verbatim copy validated against the target, storing nothing (§8.3.2)" | ✅ |
| US9-3 | Save sends `schemaRevision`, `data`, `basedOnVersionId`; new version shown | `ContentVersionHistory.spec.tsx` → "saves a valid copy as is, with its target and source (scenario 3)"; `http/apps.spec.ts` → "reads the live version for a schema revision with ?schemaRevision=, and sends the target revision on writes (spec 013)" | ✅ |
| US9-4 | Rename only: no `data`, no version | `ContentVersionSwitcher.spec.tsx` → "sends no document for a rename, creating no version (scenario 4)"; `contentVersions.spec.ts` → "renames without a version; a language change writes one…" | ✅ |
| US9-5 | History newest first, read-only view, "Create version from this" | `ContentVersionHistory.spec.tsx` → "lists every version newest first, with source, base, author, and live or served", "opens a version read-only, and prepares a copy from it for editors", "offers contributors no "Create version from this"" | ✅ |
| US9-6 | `SCHEMA_REVISION_UNKNOWN`, `CONTENT_VERSION_UNKNOWN`, `CONTENT_VERSION_MISSING` explained | `ContentVersionHistory.spec.tsx` → "explains a content-version refusal (scenario 6)"; `schemaErrors.spec.ts` → "reads the content-version refusals with their details, and nothing else"; `contentVersions.spec.ts` → "refuses an unknown target revision or source version (422)" | ✅ |

### Success criteria

| SC | Criterion | Covered by | Status |
| -- | --------- | ---------- | ------ |
| SC-001 | Every type and option, saved, keyboard only | US1-2, US1-4 (keyboard reorder), US2-3; `compile.spec.ts` → "compiles every primitive node…", "compiles objects (closed), maps…" | ✅ (keyboard-only end to end: §5) |
| SC-002 | FTM 2.1.0: exactly 8 `NESTING_DEEP` + 3 `NESTED_OBJECT_LISTS`, no error | `checks.spec.ts` (§3.2 table); `SchemaBuilderPage.spec.tsx` (SC-002 case) | ✅ |
| SC-003 | Depth 9 cannot be saved | `SchemaBuilderPage.spec.tsx` (SC-003 case), "does not save while the latest check has errors or is out (FR-003)" | ✅ |
| SC-004 | Every save 409/422 has a specific message and next step | US2-5, US2-6, US2-7 | ✅ |
| SC-005 | A reference field writes only `{ type, id }` of an offered item | US5-1, US5-2; `cmsRefs.spec.ts` → "accepts exactly { type, id } of a known kind as a stored reference" | ✅ |
| SC-006 | Every scenario automated; every new page and dialog passes axe; gates green; 150 kB | This matrix; axe cases in `SchemaBuilderPage`, `SchemaBuilder`, `NodeEditor`, `ImportDialog`, `SchemaVersionsPage`, `SchemaVersionPage`, `ActivationPanel` (dialog open), `ContentVersionSwitcher`, `ContentVersionHistory`, `CmsRefField`, `GraphemeDetailPage`, `usage-list`, `AppFormPage`, `AppDetailPage`; `a11y.spec.tsx` routes; §6 | ✅ |
| SC-007 | Only activation changes what the public URL serves | `contentVersions.spec.ts` → "writes a version for the target revision, keeping the served one for the active revision", "serves the active revision’s version: activating revision 2 switches the content"; `SchemaBuilderPage.spec.tsx` scenario 3 (active stays revision 1 after a save) | ✅ (mock; the server's behaviour is 017's) |

## 4. Edge Cases & Negative Tests

| Case (spec Edge Cases) | Covered by | Status |
| ---------------------- | ---------- | ------ |
| A check answering after a newer edit is ignored | `useSchemaCheck.spec.tsx` → "ignores an answer that arrives after a newer edit, showing "checking" until the newer one answers" | ✅ |
| Check 400 (malformed definition): message and path, Save disabled | `useSchemaCheck.spec.tsx` → "names the place of a malformed definition (400 VALIDATION_ERROR, edge case)"; `shape.spec.ts` | ✅ |
| App without a version: empty root, `baseRevision: null`, `initial` | `SchemaBuilderPage.spec.tsx` → "starts an app without a version from an empty document (edge case)"; `versioning.spec.ts` → "suggests 1.0.0 for an app without a version…" | ✅ |
| A problem whose `at` names no row is listed only | `rows.spec.ts` → "places each problem at the row with the longest containing pointer; others stay unplaced" | ✅ |
| Keys with `/`, `~` and spaces map to the right rows | `rows.spec.ts` → "lists the root tree in pre-order… with escaped pointers…"; `pointer.spec.ts` → "escapes ~ and / in keys and keeps spaces and casing" | ✅ |
| Enum numbers and booleans round-trip | `NodeEditor.spec.tsx` → "edits a choice list, keeping numbers and booleans as such, with a default among the choices (edge case)" | ✅ |
| A definition used in several places: problems at use paths select the definition's row | `rows.spec.ts` (problems under `/definitions/level/…` placed at the definition's rows); `versioning.spec.ts` → "compares expanded definitions: a change inside a used definition is reported at its use path and new location" | ✅ |
| Deleting the selected field or definition moves the selection to its parent | `SchemaBuilder.spec.tsx` → "shows an imported raw fragment read-only and lets it be deleted (scenario 6)" (asserts selection and focus move to the parent) | ✅ |
| Re-resolve with a referenced item gone: 422 issues, flag stays | `ContentVersionStatus.spec.tsx` → "shows the issues of a refused re-resolve and keeps the flag (edge case)" | ✅ |
| Content of an app that needs an import: no references, server flags | `ContentsTable.spec.tsx` → "marks a legacy content and one edited by the previous release (US6 scenario 1)"; `seedApps.spec.ts` → "has Word Garden (legacy), needing an import…" | ✅ |
| Active version older than the latest: builder opens the latest, app page says so | `SchemaBuilderPage.spec.tsx` → "opens the latest revision even when it is not active…"; `AppDetailPage.spec.tsx` → "says when the latest revision is saved but not active…" | ✅ |
| Activation racing a new content without a version: 409 lists it | `ActivationPanel.spec.tsx` → "shows the server’s blocking list when it refuses (409 ACTIVATION_BLOCKED, scenario 3)" | ✅ |
| Content with versions only for an inactive schema version: Schema outdated, Launch disabled | `ContentsTable.spec.tsx` → "shows the server’s flags as badges and disables Launch when the app would get nothing…" | ✅ |
| Legacy content: switcher lists no version; Create version prepares from the stored document | `ContentVersionSwitcher.spec.tsx` → "says when the content has no version for the revision asked for"; `ContentVersionHistory.spec.tsx` → "lists every version newest first…" (an "adopted from the stored document" version) | ✅ (switcher with zero versions only through the mock seed; see §7) |
| Creating or editing an app never fetches a schema from the app | `mock/apps.spec.ts` → "never loads a schema from the app URL when an app is created or edited (spec 013, US4)" | ✅ |
| Compiled schemas byte for byte as contract §5 | `compile.spec.ts` → "emits the reserved cms-* definitions exactly as contract §5.3…", "writes every schema in the contract’s key order (§5.1)…", "is deterministic" | ✅ |
| FTM round trip: import gives the same verdicts as the original | `importer.spec.ts` → "imports with no raw node and no warning…", "gives the same verdict as the original for %s", "has both verdicts in the corpus" | ✅ |
| Unsafe and invalid patterns | `pattern.spec.ts` (ReDoS shapes; the adjacent-quantifier residual risk is documented by its own case) | ✅ |
| Too large definitions (5,000 nodes, 200 definitions) | `checks.spec.ts` → "refuses a definition over 5,000 nodes or 200 named definitions (TOO_LARGE)" | ✅ |
| Dev server ports 5712 / 5713, strict port | `app/devServer.spec.ts` → both cases | ✅ |

## 5. Manual & Exploratory Checklist

Follow [quickstart.md](./quickstart.md) in mock mode (`npm run dev`, <http://localhost:5712>).

- [ ] Keyboard-only: build a field of every type, reorder with Move up/down, Indent/Outdent, save a version (SC-001)
- [ ] Screen reader announces "Checking…", the check result, and the save outcome (NVDA or VoiceOver)
- [ ] Color contrast of the strong-warning and badge styles in light and dark themes (automated by `theme.spec.ts`
  for theme tokens only)
- [ ] Responsive layout of the builder (tree, settings, preview) at 360px, 768px and 1280px
- [ ] Cross-browser: Chrome, Firefox, Safari, Edge (latest)
- [ ] FTM references preview: give the waiting content a 3.0.0 version, activate 3.0.0, Launch opens the 3.0.0 document
- [x] HTTP mode against cl-cms-express-api 017 (`CMS_API_PROXY_TARGET=http://localhost:5713`): create an app with the
  builder (no `content-schema.json` served by the app), save, activate, content versions, usages. Done by QA, see
  "End-to-end run against the real API" in §6

### End-to-end run against the real API (QA, 2026-10-22 22:12–22:18 UTC, contract v5.1)

QA ran the SPA in HTTP mode against cl-cms-express-api 017 and captured the screens and the API's answers.

| Flow | Result |
| ---- | ------ |
| App without a schema (`{ name, url }`): app page prompt, builder note, Import dialog | ✅ |
| New app with the builder (`{ name, url, definition }`) | ❌ before T043: the server answered 201, then the page showed "$.schemaProblems: expected an array" (a second click got 409). Fixed by T043 |
| Every app with a schema (detail, versions, builder, content pages; FTM included) | ❌ before T043: the same decode error. Fixed by T043 |
| Save a version, versions list and page, readiness (blocked), activation, activation history | ✅ |
| Content create, versions per schema version, prepare, re-resolve, the content-version history | ✅ |
| Strict reference refusals (free text), a content write to an app without a schema (422 `SCHEMA_REVISION_UNKNOWN`) | ✅ |
| Grapheme, sound and word usages; grapheme delete refused (409 `REFERENCED`) | ✅ |
| Import by upload; the app URL is fetched only on the admin's import or the deprecated reload | ✅ |

The only defect was the `schemaProblems` BLOCKER (T043). Everything else worked against the real API. After T043, all
31 captured API answers (apps, summaries, versions, check and import results, readiness, activations, contents,
content versions, prepared versions, usages, graphemes, words) decode with the client's decoders. That check was run
offline on the captured answers and has not been committed. A live HTTP-mode re-run on a build with T043 is the next
check. Screens and answers: `/tmp/claude-1000/-home-miguel-projects-curiouslearning/849d3bb9-4e28-4fce-893f-b879023aec71/scratchpad/e2e/out/`.

## 6. Results

### Latest `npm run verify` (at T043 `8526ec9`, 2026-10-23, `node:22-bookworm-slim`, `CI=true`)

| Gate | Result | Notes |
| ---- | ------ | ----- |
| lint | ✅ | oxlint: 0 warnings, 0 errors |
| typecheck | ✅ | `tsc -b` (app, node and test configs) |
| test | ✅ 3056/3056 tests, 174/174 suites | Under heavy host load (other agents' containers) single tests in unrelated suites hit the 15 s timeout on some earlier runs (`SchemaBuilderPage` scenario 5, `LanguagesPage`, `GraphemeImage`, `EntryList`); each passed alone and on the re-run. See §7 |
| build | ✅ | Vite production build |
| size | ✅ 135.75 kB initial JS (budget 150 kB) | 65 chunks, no cycles, lazy chunks only loaded lazily |

The T044 commit (this plan) changes no code; `npm run verify` passes on it as well.

### Coverage (`jest --coverage`, 3056 tests, at `8526ec9`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| All of `src/` | 94.10% | 86.68% | 96.88% | 96.41% |
| `src/features/apps/` | 94.60% | 87.39% | 96.13% | 96.03% |
| `src/features/apps/builder/` | 94.16% | 86.82% | 94.23% | 94.17% |
| `src/features/apps/versions/` | 92.24% | 79.70% | 89.47% | 95.92% |
| `src/features/apps/model/definition/` | 91.09% | 78.92% | 100.00% | 93.53% |
| `src/shared/api/http/` | 97.34% | 91.52% | 99.52% | 98.96% |
| `src/shared/api/mock/` | 91.85% | 82.65% | 97.62% | 95.63% |
| `src/shared/api/mock/schema/` | 88.92% | 83.52% | 97.54% | 94.25% |
| `src/shared/ui/usage-list.tsx` | 100.00% | 90.91% | 100.00% | 100.00% |

Lowest line coverage among the feature's files: `builder/CheckStatus.tsx` 70% (some failure wordings),
`model/contentFlags.ts` 80%.

## 7. Known Gaps & Risks

- **The real API run predates T043.** QA's HTTP-mode run found one BLOCKER: the decoder required `schemaProblems`,
  which the API sends only for `needs-import`. The defect was hidden by the mock (it always sent `[]`), by the fixture
  and by the data model. T043 fixes all four. To keep this from happening again, the mock now reads its apps with the
  HTTP decoder, and a spec checks that each optional `App` field is optional in the decoder. The captured answers
  decode after the fix. A live re-run on the fixed build is still to do.
- **G1 (contract gap)**: a new app cannot be live-checked or created from an import (the check and import endpoints
  need an existing app). New app shows the server's problems from the create 422 only; import is offered once the app
  exists.
- **No seeded app without a schema** in the mock: New app always sends a definition (US4-1), so the `SCHEMA_MISSING`
  prompts are tried in the specs (the mock's `apps.create({ name, url })`), not by hand in mock mode. In HTTP mode an
  app the API registered with `{ name, url }` shows them.
- **Flaky timeouts under load**: with other agents' containers on the same WSL host (load average up to 22), single
  tests occasionally exceed the 15 s Jest timeout; they pass alone and on re-run. Not a product defect; CI runs with
  2 workers on a dedicated runner.
- **Legacy content with no version** in the switcher is tested through the seed's Word Garden content and the history
  ("adopted from the stored document"); the "Create version for X" path from a stored document is covered by the mock
  (`contentVersions.spec.ts`), not by a separate UI case.
- **Coverage**: branch coverage of `versions/` and `model/definition/` is under 80% (mostly defensive branches and
  failure wordings); every acceptance scenario is still automated.
- **Pattern safety**: the mock's ReDoS check does not detect adjacent overlapping quantifiers (accepted residual risk,
  documented by `pattern.spec.ts`); the server applies its own check.

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | cms-app-dev (Claude) | 2026-10-23 | Ready for QA |
| Reviewer | | | |
