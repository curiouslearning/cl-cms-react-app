---
description: "Task list for the CMS schema builder"
---

# Tasks: CMS Schema Builder

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/schema-builder-contract.md](./contracts/schema-builder-contract.md) (v5)

**Amended 2026-10-22 for contract v5** (active schema version, content versions, launch preview, ports): T001–T010 are
done and unchanged; the tasks from T011 on were renumbered and re-planned so the builder UI (US1) comes before content
versions and activation. Checkpoint for the user after T019 (the builder usable in mock mode).

**Tests**: required (constitution III). In every task the `it(...)` cases are written first, seen failing, then the
code. Each task is one commit with `npm run verify` green.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Commit the spec artifacts (`docs(schema-builder)`): spec, plan, research, data model, quickstart, tasks,
  checklist and the contract copy in `specs/013-schema-builder/`

## Phase 2: Foundational (API types, client, mock server logic)

- [X] T002 Seed ids and phoneme labels (research R15, A5): grapheme, sound and word ids in
  `src/shared/api/mock/seed.ts` become UUIDs (`seedIds` keeps readable helpers), new ids from the mock are UUIDs
  (`src/shared/api/mock/db.ts` `newUuid`), seed phonemes get IPA-like labels (`/k/`); update the specs that hard-code
  ids or labels
- [X] T003 Error codes and details (research R3): `ApiError.code`/`details` and `ValidationIssue.code` in
  `src/shared/api/errors.ts`, `types.ts`; filled by `src/shared/api/http/transport.ts`; reader
  `referencedCountOf` in `src/shared/api/schemaErrors.ts` with specs
- [X] T004 Definition and schema DTOs (data-model): types in `src/shared/api/types.ts`; decoders for definitions,
  problems, suggestions, versions, check and import results in `src/shared/api/http/schemaDto.ts` (+ spec); the
  save-refusal reader `saveFailureOf` in `src/shared/api/schemaErrors.ts`
- [X] T005 [P] Mock schema basics (contract §2, §3.3, §3.4 versions, §7.1 shape): `src/shared/api/mock/schema/`
  `pointer.ts`, `canonical.ts`, `semver.ts`, `pattern.ts` (ReDoS check), `shape.ts` (400 `VALIDATION_ERROR` with
  Zod-style paths), each with a spec
- [X] T006 Mock compiler (contract §5): `src/shared/api/mock/schema/compile.ts` authoring and public schemas, `x-cms-ref`,
  `cms-*` `$defs`; spec compiles every node type and validates documents with Ajv 2020
- [X] T007 Mock importer (contract §4): `src/shared/api/mock/schema/importer.ts`; `fixtures/ftm-definition.json` = the
  import of FTM 2.1.0; spec: the mapping table, raw fragments with `IMPORTED_AS_RAW`, dropped annotations, refusals
  (`IMPORT_FAILED`), and the FTM round trip (same verdicts on a corpus, 0 raw nodes, fixture equality)
- [X] T008 Mock checks and guardrails (contract §3.1–§3.3, §7.1): `checks.ts`, `guardrails.ts`; spec covers every
  error/warning code and the exact FTM 2.1.0 warning table of §3.2
- [X] T009 Mock version suggestion (contract §3.4): `versioning.ts` (expand, compare, bump, suggested, understated);
  spec covers every breaking and additive code, `patch`, `none`, `initial`
- [X] T010 Mock references (contract §6, §9): `references.ts` (collect from a document, public projections, fingerprints,
  resolve, outdated reasons); spec
- [X] T011 Fix T006: compiler output to contract §5.1/§5.3 (research R22): every compiled node in the §5.1 key order
  (`title`, `description`, then the table's keywords; `reference` as listed; document `$schema`, `title`,
  `description`, `x-schema-version`, root keywords, `$defs`); the reserved `cms-*` definitions verbatim from §5.3 in
  `src/shared/api/mock/schema/cmsDefs.ts`, appended after the app's definitions in the order `cms-grapheme`,
  `cms-word`, `cms-sound`, `cms-grapheme-sound` (the last only with grapheme or word); spec compares
  `JSON.stringify(…, null, 2) + "\n"` with the contract's JSON and checks key orders
- [X] T012 Contract v5 renames on T004/T009 (contract §0 rows 3–4, §3.4, §7.2): `VersionSuggestion.latest` (was
  `current`) in `types.ts`, `http/schemaDto.ts` and `mock/schema/versioning.ts`; `SchemaVersionSummary` `active`,
  `latest`, `missingContentCount` (was `current`); `saveFailureOf` reads `latestRevision` / `latestSchemaVersion`;
  update the specs
- [X] T013 Local ports (contract §12, U15, research R21): `vite.config.ts` dev server on 5712 (`strictPort`) and default
  proxy target `http://localhost:5713`; `.env.example` and README; seeded FTM app URL `http://localhost:5720/`
  (`seed.ts`); a spec for the config values
- [X] T014 Schema versions end to end (contract §8.1 without activation, §8.2 fields, §3.4 save rules): `CmsApi.schemas`
  `active`, `versions`, `version`, `save`, `check`, `importSchema`; `AppSummary`/`App` `schemaRevision` (active),
  `latestSchemaRevision`, `schemaStatus`, `schemaProblems` in `CmsApi.ts`/`types.ts`; HTTP `http/schemas.ts` (+ app
  decoders); mock `mock/schemas.ts` with version records in `db.ts` (save rules against the **latest** version, the
  first version activated, the 200 no-op, every 409/422), `contentCount`/`missingContentCount` from the contents'
  pinned revision (until T020); seed FTM as revision 1 (the Word Garden `needs-import` app is built here as a helper,
  `legacyApp`, and seeded by T022); the deprecated create/patch/reload keep their v2 behaviour in the mock until T028
  removes them; specs for the HTTP mapping and the mock rules

## Phase 3: User Story 1 - Design a schema in the builder (P1) 🎯 MVP

- [X] T015 [US1] Definition tree model (research R5, R6): `src/features/apps/model/definition/` pointers, node factories,
  field add/delete/move/indent/outdent, type change, definition add/rename/delete, row list and problem placement; specs
- [X] T016 [US1] Builder tree and reorder (US1 scenarios 1, 3, 4, 6, 11; research R18 loading): `src/features/apps/builder/FieldTree.tsx`,
  `SchemaBuilder.tsx`, `src/features/apps/components/SchemaBuilderPage.tsx` (loads the latest version, `?from=N`,
  header with revision, active and latest), route `/apps/:id/schema` (admin) in `src/app/routes.tsx`/`lazyPages.ts`,
  "Edit schema" link on the app page (admins); specs (keyboard reorder with focus kept, key with spaces, raw read-only,
  axe)
- [X] T017 [US1] Node editor and named definitions (US1 scenarios 2, 5): `src/features/apps/builder/NodeEditor.tsx` for every
  type and option; definitions section (add, rename with refs, delete); specs
- [X] T018 [US1] Live check and problems (US1 scenarios 7, 8, 10; US2 scenario 8): `useSchemaCheck.ts` (debounce,
  latest wins), problems at rows, `ProblemSummary.tsx`, Save gating, Retry; specs with the FTM warnings
- [X] T019 [US1] Live preview (US1 scenario 9): `src/features/apps/builder/PreviewPanel.tsx` (lazy editor chunk); spec.
  **Checkpoint**: the builder is usable in mock mode; stop and report

## Phase 4: Foundational for content versions and activation

- [X] T020 Content versions in the mock and the client (contract §8.3, §6.5, §9, §6.6 status; research R19, A6):
  types (`LiveContentVersion`, `ContentVersionSummary`, `ContentVersion`, `PreparedContentVersion`, `PublicStatus`,
  the new `ContentSummary`/`AppContent` keys, `ContentInput.schemaRevision`, `ContentPatch`); `CmsApi.appContents`
  `get(…, { schemaRevision })`, `create`, `update` (PATCH rules: data → new version for the target, language change
  without data, rename only, 400 for `schemaRevision`/`basedOnVersionId` alone), `versions`, `version`, `prepare`,
  `resolve(…, { schemaRevision })`; mock `mock/contentVersions.ts` (records in `db.ts`, Ajv validation against the
  target version's compiled schema, references via T010, live/served, per-version flags, `schemaOutdated` against the
  active version, `publicStatus`, the mirror, `SCHEMA_REVISION_UNKNOWN`, `CONTENT_VERSION_UNKNOWN`,
  `CONTENT_VERSION_MISSING`); `contentCount`/`missingContentCount` from live versions; `contentVersionFailureOf` in
  `schemaErrors.ts`; HTTP mapping and decoders; specs
- [X] T021 Activation (contract §8.1a; research R17, R20): `schemas.activate`, `readiness`, `activations`; mock blocking
  (`missing-version`, `previous-release-edit`), the app's schema and every content's mirror switched, activation
  records (the first version's with `previousRevision: null`); `activationBlockedOf`; HTTP mapping; specs
- [X] T022 Seed with versions (research R15): `FTM references preview` (2.1.0 active, 3.0.0 latest inactive; the three
  contents of R15), the Feed The Monster starter's content version, `Word Garden (legacy)` (needs an import, from
  `legacyApp`) with its unversioned content flagged
  `previousReleaseEdit`; `seedApps.ts` (+ spec checking every state R15 promises)
- [X] T023 Phonics usages and delete guards (contract §8.5 v5): `graphemes.usages`, `graphemes.soundUsages`,
  `words.usages` (one `Usage` per live content version of any schema version, `contentVersionId`, `schemaRevision`,
  `schemaVersion`, `active`); 409 `REFERENCED` with `contentCount` (distinct contents) in the mock's deletes; HTTP
  mapping; specs

## Phase 5: User Story 2 - Versions (P1)

- [X] T024 [US2] Version panel and save (US2 scenarios 1–8, 11, US1 scenario 12): `VersionPanel.tsx`, save with
  `baseRevision` = latest, "saved, not active" with the link, the 200 no-op, every 409/422 case (`latestRevision`,
  `latestSchemaVersion`), conflict choices, unsaved-edits guard; specs
- [X] T025 [US2] Versions pages (US2 scenarios 9–10): `SchemaVersionsPage.tsx` (Active/Latest badges, `contentCount`,
  `missingContentCount`), `SchemaVersionPage.tsx` (read-only tree, warnings, changes, compiled schemas via a
  generalised `SchemaViewer`, "Start from this revision"), routes; specs with axe

## Phase 6: User Story 8 - Activation (P1)

- [X] T026 [US8] Readiness, activate, switch back and history (US8 scenarios 1–6): `src/features/apps/versions/ActivationPanel.tsx`
  on the version page (readiness, confirmation dialog, 409 `ACTIVATION_BLOCKED`), `ActivationHistory.tsx` on the
  versions page; specs with axe (page and dialog)

## Phase 7: User Story 3 - Import (P1)

- [X] T027 [US3] Import dialog and needs-import prompt (US3 scenarios 1–6): `ImportDialog.tsx` (upload, fetch once,
  confirm replace, browser refusal, server refusal), `importedFrom` on save, needs-import notice in the builder; specs

## Phase 8: User Story 4 - App pages (P1)

- [X] T028 [US4] App pages on versions (US4 scenarios 1–4): new app with the builder (no live check, G1), app page without
  Reload schema (active revision, latest revision when it differs, status, links, needs-import prompt), edit form
  without schema, list marker; remove `reloadSchema`, schema create/patch and `SchemaSourceField` from client, mock and
  UI; specs; routes in `src/app/a11y.spec.tsx`

## Phase 9: User Story 5 - Reference picker (P1)

- [X] T029 [US5] Strict reference picker (US5 scenarios 1–5, 7, 8): `x-cms-ref` keyword in `schemaTools.ts`,
  `CmsRefField.tsx`/`CmsObjectField` registered in `DocumentForm` and `CollectionField`, options for references in
  `cmsOptions.tsx`/`cmsSources.ts`; specs
- [X] T030 [US5] Reference issues on fields (US5 scenario 6): codes explained on the field and in `ValidationIssues.tsx`;
  specs

## Phase 10: User Story 9 - Content versions (P1)

- [X] T031 [US9] Switcher and target form (US9 scenarios 1, 4; US5 scenario 9): `?schemaRevision=` on the content page,
  `ContentVersionSwitcher.tsx`, the form from the shown version's schema revision, saves with `schemaRevision` and
  `basedOnVersionId`, rename-only without `data`; specs with axe
- [X] T032 [US9] Create a version and the history (US9 scenarios 2, 3, 5, 6): prepare → prepared form with issues →
  save; `ContentVersionHistory.tsx` with the read-only version dialog and "Create version from this"; the
  `contentVersionFailureOf` messages; specs with axe (dialog)

## Phase 11: User Story 6 - Flags, re-resolve and launch (P2)

- [X] T033 [US6] Flags, re-resolve and launch (US6 scenarios 1–5): badges in `ContentsTable.tsx` (`schemaOutdated`,
  `referencesOutdated`, `previousReleaseEdit`, `publicStatus`), Launch disabled with the reason, the schema-outdated note
  and the outdated references list with Re-resolve (shown revision) in `ContentFormPage.tsx`; specs

## Phase 12: User Story 7 - Usage on phonics pages (P2)

- [X] T034 [US7] "Used in" and refused deletes (US7 scenarios 1–4): `src/shared/ui/usage-list.tsx` (one entry per live
  content version, schema version, active marker, link with `?schemaRevision=`), grapheme and word pages, sound delete
  in `SoundsSection.tsx`; specs with axe

## Phase 13: Polish

- [X] T035 Update `CHANGELOG.md` (Added/Changed/Removed, ports, link to the spec folder) and `quickstart.md`
- [X] T036 Generate `specs/013-schema-builder/test-plan.md` (traceability, coverage, verify results)

## Fixes

- [X] T037 Fix T016: the builder spec's harness reassigned a module variable during render (an oxlint warning); it now
  records each edit in the change handler
- [X] T038 Fix T028: the README still said creating an app loads `<app URL>/content-schema.json` (or uploads the
  schema) and offers **Reload schema**, and `schemaUrl.ts`/`mock/runtime.ts` comments still described the app form's
  schema fetch; they now describe the builder schema on create, name/URL-only edits, the schema routes, and the
  fetch as the builder's one-time import only (no code path changed: none fetched a schema on create or edit); a
  mock spec now guards that creating or editing an app never calls the schema fetch
- [X] T039 Fix T024: US2 scenarios 8 and 11 had no test of their save (SC-006): a version that understates the change
  saves with its warning shown, and the builder opened with `?from=N` saves with the latest revision as `baseRevision`

## Follow-ups: contract v5.1 (2026-10-23)

- [X] T040 Contract v5.1 (changes 16–19): copy the API's contract to `contracts/schema-builder-contract.md`; `AppInput`
  `definition` optional (`POST /api/apps {name, url}` registers an app without a schema, nothing fetched); the
  `SCHEMA_MISSING` problem code; the mock creates such an app (`schemaVersion: ""`, revisions `null`, `needs-import`,
  `[SCHEMA_MISSING]`), refuses its content writes with 422 `SCHEMA_REVISION_UNKNOWN` `{ schemaRevision: null }`,
  gives each outdated reference one reason in the §9 order (`missing`/`wrong-language` before `snapshot-stale`), and
  adopts without re-validating, recording unresolvable references with an empty fingerprint (§8.3.4); specs
- [X] T041 Contract v5.1 §10 prompts: an app whose `schemaProblems` has `SCHEMA_MISSING` says it has no schema yet
  (schema version "None yet"); admins get "Build the first version" (the builder) and "Import a JSON Schema" (the
  builder with `?import=1`, which opens the Import dialog), others are told an admin has to; the builder says the same
  with Import; a content write refused with 422 `SCHEMA_REVISION_UNKNOWN` `{ schemaRevision: null }` explains it (the
  content-version refusals are now shown before a 422's problem list); the word page's 409 `REFERENCED` gets a spec
  like the grapheme's; specs with axe
- [X] T042 Record contract v5.1 in `CHANGELOG.md` and `test-plan.md` (the follow-ups' traceability, verify, coverage)
- [X] T043 Fix T014: the `app` decoder required `schemaProblems`, which the API sends only for `needs-import` (contract
  v5.1 §8.2, OpenAPI `App`), so in HTTP mode every app with a schema failed to load and New app reported a failure
  after a 201 (QA end-to-end BLOCKER). `schemaProblems` is now optional (`withDefault`, absent = `[]`); the mock shapes
  apps as the API does (omitted for current apps) and reads them with the same decoder; `fx.appJson` is contract-shaped
  (no `schemaProblems`, with the deprecated `schemaUrl`/`schemaFetchedAt`); `data-model.md` corrected. Every other
  `App`/`AppSummary` field is required by the OpenAPI document (checked; only `schemaProblems` is conditional)
- [X] T044 Record QA's end-to-end run against cl-cms-express-api 017 in `test-plan.md` (§5, §6, §7) with verify and coverage at T043

## Dependencies

- T011–T014 in order (T011 and T013 are independent of the others and may run first). US1 (T015–T019) needs T014.
- T024 (save) was done right after T019, before T020, so the user can save early (its dependencies, US1, were met).
- T020 needs T014 (and T010); T021 needs T020; T022 needs T021; T023 needs T020.
- US2 (T024–T025) needs US1; US8 (T026) needs T021 and T025; US3 (T027) needs T018; US4 (T028) needs T016 and T024;
  US5 (T029–T030) needs T020; US9 (T031–T032) needs T020 and T029; US6 (T033) needs T020; US7 (T034) needs T023.
  Polish last.
