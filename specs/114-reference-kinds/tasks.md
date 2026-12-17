---

description: "Tasks for spec 114, new reference kinds (syllables and sentences), web half (React)"
---

# Tasks: New reference kinds, web half (Git Issue #114)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [contracts/reference-kinds.md](contracts/reference-kinds.md)

**Prerequisites**: branch `114-reference-kinds` from `origin/develop` (`3e5c816`); the API half of #114 on the API's
`develop` (pull request #134, merge `63df276`), released before this change is.

**Tests**: MANDATORY (Constitution III). Each task's `it(...)` cases are written first, run on the tree before the
task and seen failing, then pass on the task's tree.

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(114-reference-kinds): <TaskID> <summary>`,
  body `Spec: specs/114-reference-kinds/tasks.md#<TaskID>`, then the `Co-Authored-By` trailer.
- Fast mode: each task commit runs typecheck, lint and the spec files for the files it touches, and says so in a
  `Gates (fast mode): …` body line. One full `CI=true npm run verify` runs at the end of the branch, before the
  documents' counts are written.

## Phase 1: Foundational (kinds, mock, contract)

- [ ] T001 [US1, US2, US3] The two kinds end to end in the client types and the mock: `ReferenceKind` and
  `REFERENCE_KINDS` in `src/shared/api/types.ts`; `cms-syllable` and `cms-sentence` in `mock/schema/cmsDefs.ts`, the
  API's order of reserved definitions in `mock/schema/compile.ts`; projections and lookup in
  `mock/schema/references.ts`; usages and the `REFERENCED` delete guard in `mock/phrases.ts`; syllable and sentence
  targets in `mock/library.ts`; the names in `contentFlags.ts` `KIND_NAMES`, `NodeEditor.tsx` `KIND_LABELS` and
  `CmsRefField.tsx` `KIND_WORDS` (required by the type); the snapshot `src/test/contract/openapi-schemas.json`
  refreshed from the API's `develop` and a `contentVersionOutdatedSentenceJson`-style fixture in
  `src/test/contractFixtures.ts`. Specs first: `compile.spec.ts` (the new block byte for byte against
  `contracts/reference-kinds.md`, the order), `references.spec.ts` (resolve, missing, wrong language, outdated),
  `phrases.spec.ts` (usages, 409 `REFERENCED`, delete after the content goes), `library.spec.ts` (`usedBy`),
  `http/apps.spec.ts` (an outdated sentence reference decodes), `contractFixtures.spec.ts`.

## Phase 2: User Story 1 - The builder offers the kinds (P1)

- [ ] T002 [US1] "Can point at" offers Syllable and Sentence in canonical order and the type select reads "Reference
  (grapheme, word, sound, syllable, sentence)" (`builder/NodeEditor.tsx`, `model/definition/nodes.ts`). Specs first in
  `builder/NodeEditor.spec.tsx`.

## Phase 3: User Story 2 - The content form picks them (P1)

- [ ] T003 [US2] Syllables and sentences in the reference picker: `refOptions` and `buildCatalog` take the language's
  syllables and sentences (groups "Syllables", "Sentences", label = text, play URL when recorded; kind order from
  `REFERENCE_KINDS`) in `model/cmsRefs.ts` and `model/cmsSources.ts`; `editor/cmsOptions.tsx` loads
  `api.syllables.list` / `api.sentences.list` only for a schema with a reference allowing the kind. Specs first in
  `cmsRefs.spec.ts`, `cmsSources.spec.ts`, `cmsOptions.spec.tsx` (requests made and not made) and
  `CmsRefField.spec.tsx` (pick a sentence, play a syllable, unknown sentence, read-only, jest-axe).

## Phase 4: User Story 3 - Names in usages (P2)

- [ ] T004 [US3] The usage list names "(the syllable)" and "(the sentence)" in `src/shared/ui/usage-list.tsx`. Spec
  first in `usage-list.spec.tsx`.

## Phase 5: Documents (one commit each)

- [ ] T005 PRD: R-12, R-23 and R-24 rows name syllables and sentences, trace targets, version, change log, in
  `docs/specs/PRD.md`.
- [ ] T006 DEVSPEC: section 20.2 and 20.3 (the kinds, the picker's lists and groups), section 14 (the mock follows the
  API's spec 114), version, change log, in `docs/specs/DEVSPEC.md`.
- [ ] T007 UISPEC: S16 (the kinds under "Can point at") and S19 (the picker's groups, play, unknown item), version,
  change log, in `docs/specs/UISPEC.md`.
- [ ] T008 TESTSPEC: the counts of the touched specs, inventory counts, the R-rows and the end-of-branch gate numbers,
  version, change log, in `docs/specs/TESTSPEC.md`.
- [ ] T009 CHANGELOG: the change under `## [Unreleased]`, in `CHANGELOG.md`.
- [ ] T010 Test plan: `specs/114-reference-kinds/test-plan.md` from `.specify/templates/test-plan-template.md` with the
  traceability matrix and the gate results.

## Dependencies

T001 before T002 to T004 (T002 to T004 may go in any order, each its own commit); T005 to T010 after T004 (T008 and
T010 after the full verify).
