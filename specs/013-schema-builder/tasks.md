---
description: "Task list for the CMS schema builder"
---

# Tasks: CMS Schema Builder

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/schema-builder-contract.md](./contracts/schema-builder-contract.md)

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
- [ ] T004 Definition and schema DTOs (data-model): types in `src/shared/api/types.ts`; decoders for definitions,
  problems, suggestions, versions, check and import results in `src/shared/api/http/dto.ts` (+ `dto.spec.ts`); the
  save-refusal reader `saveFailureOf` in `src/shared/api/schemaErrors.ts`
- [ ] T005 [P] Mock schema basics (contract §2, §3.3, §3.4 versions, §7.1 shape): `src/shared/api/mock/schema/`
  `pointer.ts`, `canonical.ts`, `semver.ts`, `pattern.ts` (ReDoS check), `shape.ts` (400 `VALIDATION_ERROR` with
  Zod-style paths), each with a spec
- [ ] T006 Mock compiler (contract §5): `src/shared/api/mock/schema/compile.ts` authoring and public schemas, `x-cms-ref`,
  `cms-*` `$defs`; spec compiles every node type and validates documents with Ajv 2020
- [ ] T007 Mock importer (contract §4): `src/shared/api/mock/schema/importer.ts`; `fixtures/ftm-definition.json` = the
  import of FTM 2.1.0; spec: the mapping table, raw fragments with `IMPORTED_AS_RAW`, dropped annotations, refusals
  (`IMPORT_FAILED`), and the FTM round trip (same verdicts on a corpus, 0 raw nodes, fixture equality)
- [ ] T008 Mock checks and guardrails (contract §3.1–§3.3, §7.1): `checks.ts`, `guardrails.ts`; spec covers every
  error/warning code and the exact FTM 2.1.0 warning table of §3.2
- [ ] T009 Mock version suggestion (contract §3.4): `versioning.ts` (expand, compare, bump, suggested, understated);
  spec covers every breaking and additive code, `patch`, `none`, `initial`
- [ ] T010 Mock references (contract §6, §9): `references.ts` (collect from a document, public projections, fingerprints,
  resolve, outdated reasons); spec
- [ ] T011 Schema versions end to end (contract §8.1, §8.2 fields): `CmsApi.schemas` and `AppSummary`/`App` fields in
  `src/shared/api/CmsApi.ts`/`types.ts`; HTTP `src/shared/api/http/schemas.ts` (+ app decoders); mock
  `src/shared/api/mock/schemas.ts` (current, versions, version, save rules, check, import) with version records in
  `db.ts`; seed FTM as revision 1 and the `Word Garden (legacy)` needs-import app (`seedApps.ts`); specs for the HTTP
  mapping and the mock rules
- [ ] T012 Contents with references (contract §6.5, §8.3, §9): `ContentSummary`/`AppContent` flags,
  `appContents.resolve`; mock content saves validate with Ajv against the current version, check references, store the
  resolved snapshot and fingerprints, compute flags and re-resolve; HTTP mapping; seed the `FTM references preview` app
  (2.1.0 → 3.0.0) with a schema-outdated, a resolving and a references-outdated content; specs
- [ ] T013 Phonics usages and delete guards (contract §8.5): `graphemes.usages`, `graphemes.soundUsages`,
  `words.usages`; 409 `REFERENCED` with `contentCount` in the mock's deletes; HTTP mapping; specs

## Phase 3: User Story 1 - Design a schema in the builder (P1) 🎯 MVP

- [ ] T014 [US1] Definition tree model (research R5, R6): `src/features/apps/model/definition/` pointers, node factories,
  field add/delete/move/indent/outdent, type change, definition add/rename/delete, row list and problem placement; specs
- [ ] T015 [US1] Builder tree and reorder (US1 scenarios 1, 3, 4, 6, 11): `src/features/apps/builder/FieldTree.tsx`,
  `SchemaBuilder.tsx`, `src/features/apps/components/SchemaBuilderPage.tsx`, route `/apps/:id/schema` (admin) in
  `src/app/routes.tsx`/`lazyPages.ts`; specs (keyboard reorder with focus kept, key with spaces, raw read-only, axe)
- [ ] T016 [US1] Node editor and named definitions (US1 scenarios 2, 5): `src/features/apps/builder/NodeEditor.tsx` for every
  type and option; definitions section (add, rename with refs, delete); specs
- [ ] T017 [US1] Live check and problems (US1 scenarios 7, 8, 10; US2 scenario 8): `useSchemaCheck.ts` (debounce,
  latest wins), problems at rows, `ProblemSummary.tsx`, Save gating, Retry; specs with the FTM warnings
- [ ] T018 [US1] Live preview (US1 scenario 9): `src/features/apps/builder/PreviewPanel.tsx` (lazy editor chunk); spec

## Phase 4: User Story 2 - Versions (P1)

- [ ] T019 [US2] Version panel and save (US2 scenarios 1–8, US1 scenario 12): `VersionPanel.tsx`, save with
  `baseRevision`, the 200 no-op, every 409/422 case, conflict choices, unsaved-edits guard; specs
- [ ] T020 [US2] Versions pages (US2 scenarios 9–10): `SchemaVersionsPage.tsx`, `SchemaVersionPage.tsx` (read-only tree,
  warnings, changes, compiled schemas via a generalised `SchemaViewer`), routes; specs with axe

## Phase 5: User Story 3 - Import (P1)

- [ ] T021 [US3] Import dialog and needs-import prompt (US3 scenarios 1–6): `ImportDialog.tsx` (upload, fetch once,
  confirm replace, browser refusal, server refusal), `importedFrom` on save, needs-import notice in the builder; specs

## Phase 6: User Story 4 - App pages (P1)

- [ ] T022 [US4] App pages on versions (US4 scenarios 1–4): new app with the builder (no live check, G1), app page without
  Reload schema (revision, status, links, needs-import prompt), edit form without schema, list marker; remove
  `reloadSchema`, schema create/patch and `SchemaSourceField` from client, mock and UI; specs; routes in `src/app/a11y.spec.tsx`

## Phase 7: User Story 5 - Reference picker (P1)

- [ ] T023 [US5] Strict reference picker (US5 scenarios 1–5, 7, 8): `x-cms-ref` keyword in `schemaTools.ts`,
  `CmsRefField.tsx`/`CmsObjectField` registered in `DocumentForm` and `CollectionField`, options for references in
  `cmsOptions.tsx`/`cmsSources.ts`; specs
- [ ] T024 [US5] Reference issues on fields (US5 scenario 6): codes explained on the field and in `ValidationIssues.tsx`;
  specs

## Phase 8: User Story 6 - Flags and re-resolve (P2)

- [ ] T025 [US6] Flags and re-resolve (US6 scenarios 1–4): badges in `ContentsTable.tsx`, the outdated-schema note and the
  outdated references list with Re-resolve in `ContentFormPage.tsx`; specs

## Phase 9: User Story 7 - Usage on phonics pages (P2)

- [ ] T026 [US7] "Used in" and refused deletes (US7 scenarios 1–4): `src/shared/ui/usage-list.tsx`, grapheme and word
  pages, sound delete in `SoundsSection.tsx`; specs with axe

## Phase 10: Polish

- [ ] T027 Update `CHANGELOG.md` (Added/Changed/Removed, link to the spec folder)
- [ ] T028 Generate `specs/013-schema-builder/test-plan.md` (traceability, coverage, verify results)

## Dependencies

- T002–T013 in order (each builds on the previous types/mock); T005 can start right after T004.
- US1 (T014–T018) needs T011. US2 needs US1. US3 needs T017. US4 needs T015 and T019. US5 needs T012. US6 needs T012.
  US7 needs T013. Polish last.
