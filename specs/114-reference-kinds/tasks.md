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

## Phase 1: Foundational (kinds, mock, contract, names, builder)

- [X] T001 [US1, US3] The two kinds in the client and the mock. Widening `ReferenceKind` reaches every map keyed by it,
  so one commit carries them all: `ReferenceKind` and `REFERENCE_KINDS` in `src/shared/api/types.ts`; `cms-syllable`
  and `cms-sentence` in `mock/schema/cmsDefs.ts` and the API's order of reserved definitions in
  `mock/schema/compile.ts`; projections and lookup in `mock/schema/references.ts`; usages and the `REFERENCED` delete
  guard in `mock/phrases.ts`; syllable and sentence targets in `mock/library.ts`; the snapshot
  `src/test/contract/openapi-schemas.json` refreshed from the API's `develop` and `outdatedSentenceContentJson` in
  `src/test/contractFixtures.ts`; the names: `contentFlags.ts` `KIND_NAMES`, `usage-list.tsx` `NAMES`,
  `CmsRefField.tsx` `KIND_WORDS`, the builder's `KIND_LABELS` ("Can point at" then offers the five kinds) and the type
  label in `model/definition/nodes.ts`; the picker's model `model/cmsRefs.ts` and `model/cmsSources.ts`
  (`refOptions` and `buildCatalog` take the language's syllables and sentences, groups "Syllables" and "Sentences",
  label = text, play URL when recorded, kind order from `REFERENCE_KINDS`). Specs first: `compile.spec.ts` (the new
  block byte for byte against `contracts/reference-kinds.md`, the order), `references.spec.ts` (resolve, missing,
  wrong language, outdated), `usages.spec.ts` (usages, `usedBy`, 409 `REFERENCED`, delete after the content goes),
  `http/apps.spec.ts` (an outdated sentence reference decodes), `contractFixtures.spec.ts`, `NodeEditor.spec.tsx`,
  `contentFlags.spec.ts`, `usage-list.spec.tsx`, `cmsRefs.spec.ts`.

## Phase 2: User Story 2 - The content form picks them (P1)

- [X] T002 [US2] `editor/cmsOptions.tsx` loads `api.syllables.list` / `api.sentences.list` only for a schema with a
  reference allowing the kind, once per language, and hands them to the catalog. Specs first in `cmsOptions.spec.tsx`
  (requests made and not made) and `CmsRefField.spec.tsx` (pick a sentence, play a syllable, unknown sentence,
  read-only, jest-axe with the new groups).

## Phase 3: Documents (one commit each)

- [X] T003 PRD: R-12, R-23 and R-24 rows name syllables and sentences, trace targets, version, change log, in
  `docs/specs/PRD.md`.
- [X] T004 DEVSPEC: section 20.2 and 20.3 (the kinds, the picker's lists and groups), section 14 (the mock follows the
  API's spec 114), version, change log, in `docs/specs/DEVSPEC.md`.
- [X] T005 UISPEC: S16 (the kinds under "Can point at") and S19 (the picker's groups, play, unknown item), version,
  change log, in `docs/specs/UISPEC.md`.
- [X] T006 TESTSPEC: the counts of the touched specs, inventory counts, the R-rows and the end-of-branch gate numbers,
  version, change log, in `docs/specs/TESTSPEC.md`.
- [X] T007 CHANGELOG: the change under `## [Unreleased]`, in `CHANGELOG.md`.
- [X] T008 Test plan: `specs/114-reference-kinds/test-plan.md` from `.specify/templates/test-plan-template.md` with the
  traceability matrix and the gate results.

## Phase 4: Independent review (APPROVE WITH NITS, head `25d5837`; one commit each)

- [X] T009 Fix T002: the form's note names "the CMS's items", not only graphemes and words, and says "Fields with
  suggestions accept any text meanwhile" only when the form has such fields (reference fields stay disabled until the
  lists load), in `editor/cmsOptions.tsx` and `editor/cmsOptionsContext.ts`. Specs first in `cmsOptions.spec.tsx`.
- [X] T010 Fix T001: the mock's `REFERENCE_TYPES_INVALID` messages are the API's two ("A reference must allow at least
  one kind", "The reference kind "<kind>" is listed more than once"), in `mock/schema/checks.ts`. Spec first in
  `checks.spec.ts`.
- [X] T011 Fix T001: the mock's 409 `REFERENCED` message is the API's for every kind ("This <kind> is used by N
  content(s); see its usages"), in `mock/usages.ts`, `mock/lexicon.ts` and `mock/phrases.ts`. Spec first in
  `usages.spec.ts` (grapheme, sound, word, syllable and sentence).
- [X] T012 Fix T001: `editor/CmsRefField.tsx`'s doc comment names the five kinds and says a chosen syllable or
  sentence with a recording plays too. Comment only: no behaviour, so no new spec; `CmsRefField.spec.tsx` still passes.
- [X] T013 Fix T002: the two missing specs. `CmsRefField.spec.tsx`: a language with no syllables or sentences shows
  "No options" and writes nothing; `cmsOptions.spec.tsx`: a failed syllables or sentences list shows the error note
  (no free-text promise for a references-only form) and Retry loads it. Tests only: the behaviour was already there.
- [X] T014 DEVSPEC after the review: section 20.3 (the pickers wait for the lists; the note's wording) and section 27
  (the mock's `REFERENCED` and `REFERENCE_TYPES_INVALID` messages are the API's), change log, in `docs/specs/DEVSPEC.md`.
- [X] T015 UISPEC after the review: S19's "CMS items not ready" state (the note and alert wording, "No options"),
  change log, in `docs/specs/UISPEC.md`.
- [X] T016 TESTSPEC after the review: the counts of the specs the fixes touched, R-28 (a referenced syllable or
  sentence in a language's asset set is covered by the API's tests: the mock's asset set is always empty), and
  section 7 with the verify run after the fixes, change log, in `docs/specs/TESTSPEC.md`.
- [X] T017 Test plan after the review: the review's cases in section 4, the verify run after the fixes in section 6,
  in `specs/114-reference-kinds/test-plan.md`.

## Dependencies

T001 before T002; T003 to T008 after T002 (T006 and T008 after the full verify). T009 to T013 in order; T014 to T017
after them (T016 and T017 after the full verify).
