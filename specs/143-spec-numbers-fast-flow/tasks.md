---

description: "Tasks for spec 143, the spec documents' numbers at merge and fast mode by default (web half of #137 and #143)"
---

# Tasks: Spec documents' numbers at merge, fast mode by default, CI the one full run (Git Issues #137, #143)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md)

**Prerequisites**: branch `143-spec-numbers-fast-flow` from `origin/develop` at `42c05b7`, in its own worktree

**Tests**: MANDATORY (constitution Principle III). Each code task writes its `it(...)` cases first and records the red
result in its commit body.

## Format: `[ID] [P?] [Story] Description`

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(143-spec-numbers-fast-flow): <TaskID>
  <summary>`, body `Spec: specs/143-spec-numbers-fast-flow/tasks.md#<TaskID>`.
- Fast mode (asked for this work): each code commit runs `npm run lint`, `npm run typecheck` and the specs of the
  touched folder (`npx jest --maxWorkers=2 <folder>`); a documents-only commit runs lint and the document tests
  (`src/app/docs.spec.ts`, `indexHtml.spec.ts`, `architecture.spec.ts`). Each says so in a `Gates (fast mode): …` line.
  `CI=true npm run verify` runs once at the end, in the gate container (T014).
- The living documents are changed through fragments (`docs/specs/changes/143-*.md`); no version, date, trace target,
  count or change-log line by hand. The stamp waits for a person's word to merge `develop`.

## Phase 1: The spec-documents script (#137)

- [X] T001 [US1] [US2] [US3] Engine `src/build/specDocs.ts` (no imports): fragments read and refused (name, document,
  empty, line form, date, CRLF, `?`), section 7 entries, the stamp (next version, Status note, the date it is given,
  change log in issue order, trace targets, only documents with a fragment, counts refused without a TESTSPEC
  fragment, another issue's fragments refused, idempotent, nothing written on a problem), the check (counts unless a
  TESTSPEC fragment is pending, `requireStamped`, hand edits against a base on a branch with fragments). Tests first
  in `src/build/specDocs.spec.ts` on an in-memory repository.
- [X] T002 [US1] Settings `src/build/specDocsConfig.ts`: the documents, `docs/specs/changes`, section 7, section 3's
  rows (11 layers with their Where cells, the mock's `schema/` sub-count, Total, `it.each`), the git messages. Tests
  first in `src/build/specDocsConfig.spec.ts`: the rows on a small repository, the block pattern with a type
  argument, every tracked spec file of this repository in exactly one layer.
- [X] T003 [US2] [US3] Entry `scripts/specs.mjs` and the npm scripts `specs:stamp`, `specs:check`. Tests first in
  `src/build/specsScript.spec.ts`, the entry spawned in temporary git repositories: usage, dry run, stamp then check,
  a wrong count, a malformed fragment, hand edits against a base (Status version, Status note, change log, in a
  document with and without a fragment), the old rule passing, an unknown base, `--require-stamped` (a fragment left,
  counts with a fragment pending, the README alone), another issue's fragment and `--all`, a branch name with no
  issue, git missing, git seeing no repository, the UTC date, an untracked spec file not counted, the npm scripts.
- [X] T004 [US4] Two branches that each change the DEVSPEC and TESTSPEC bodies, add a spec file and fragments with a
  section 7 entry merge one after the other with no conflict (`src/build/specsScript.spec.ts`).
- [X] T005 [US5] CI: the `verify` job checks the spec documents before `npm run verify`, against the base, with
  `--require-stamped` into `main` and on a push to `main` (`.github/workflows/ci.yml`); test first in
  `src/app/workflows.spec.ts`.
- [X] T006 [US5] `docs/specs/changes/README.md` (the fragment format, section 7) and `env.README.md` ("Full local run
  in Docker": git in the slim image, a worktree's `.git` mounted, `safe.directory`, the `node_modules` volume, the
  container name and the heavy-job count).

## Phase 2: The rules (#137 and #143)

- [X] T007 [US6] Constitution 4.6.0: Development Workflow (step 5 review once the commits are in, CI on every pull
  request is the one full run, red CI, the release check step and its results, merging stamps), Delivery Artifacts
  (fast mode the default), Living Specs (document updates by fragment, Numbers at merge, Fast mode, full local mode,
  Machine load); Sync Impact Report with the pending wordings. NON-NEGOTIABLE principles untouched.
- [X] T008 [US6] `AGENTS.md` (§1 step 9, order of work, release, machine load, rules 4 and 5; §4 commands; §6) and
  `CLAUDE.md` (Essentials).
- [X] T009 [US6] `README.md` (scripts table) and `.specify/templates/tasks-template.md` (the documents' tasks by
  fragment, the gates line).
- [X] T010 [US6] Principles IV and VIII (item 2): the new wording, approved by the maintainer on 2026-12-18
  (`plan.md`, "Approval"); constitution 5.0.0.

## Phase 3: Living documents and close

- [X] T011 DEVSPEC: section 30 (scripts, CI, a new 30.4 "Spec documents' numbers"), fragment
  `docs/specs/changes/143-devspec.md`.
- [X] T012 TESTSPEC: sections 2 to 6, 11 and 12 (commands, CI, passing, the new spec files, the layer label and the
  `it.each` row in section 3), fragment `docs/specs/changes/143-testspec.md`; counts left to the stamp.
- [X] T013 `CHANGELOG.md` under `## [Unreleased]`.
- [X] T014 Full gates (`CI=true npm run verify` in the gate container, arm64); section 7 entry
  `docs/specs/changes/143-testspec-7.md`; `specs/143-spec-numbers-fast-flow/test-plan.md`.

## Phase 4: Fixes

- [X] T015 Fix T002: the `it.each` row counts only the `.each` lines section 3's block pattern counts, so it is a part
  of the Total (8 `it.each<…>(` lines whose type argument holds a `>` match `EACH` but not `BLOCK`).
- [X] T016 Fix T011: DEVSPEC section 30.4 says only a stamped document's trace targets are rewritten (a document
  with no fragment is not changed), not every document's.
- [X] T017 Fix T001: `src/build/specDocs.ts` cites the issue as "Git Issue 137", since `src/app/styling.spec.ts` reads
  " #137" as a hex color (found by the full gates in T014).
- [X] T018 Fix T002: `src/build/specDocsConfig.ts` likewise.

## Phase 5: Review findings

- [X] T019 Fix T007, T008 and T012 (review M1): fast mode also runs the whole-tree source-rule specs (`src/app/styling.spec.ts`, `architecture.spec.ts`, `fonts.spec.ts`, `startup.spec.ts`, `indexHtml.spec.ts`) for any change under `src/`: constitution, `AGENTS.md`, `CLAUDE.md`, TESTSPEC section 6 (fragment).
- [X] T020 Fix T003 (review L1): the entry reads git's index (`git ls-files`, `git cat-file --batch`), so an edit not added or an untracked fragment changes neither a check nor a stamp; the stamp refuses a document whose working copy differs from the index. DEVSPEC 30.4 (fragment).
- [X] T021 Fix T002 and T015 (review L2): the block and `.each` patterns read a type argument nested one level deep and arrow types (`it.each<A<B>>(`, `it.each<[() => T]>(`); TESTSPEC section 3's note and grep (fragment).
- [X] T022 Review L3: scenarios for a document with no fragment whose Last updated or change log alone was edited by hand on a branch with fragments; `AGENTS.md` says what `--base` refuses and so what an old-rule branch does.
- [X] T023 Review L4: DEVSPEC 30.4 (fragment) and `docs/specs/changes/README.md` state that a document the stamp does not touch keeps trace targets that can lag; the stamp is not widened.
- [X] T024 Fix T003 (review L5): the entry drops only Node's type-stripping ExperimentalWarning (matched by its message; it has no code), importing the modules after the filter; every other warning still prints.
- [X] T025 TESTSPEC section 11 (fragment): the three spec-documents spec files' counts and checks after T020 to T024.
- [X] T026 Fix T020 (second review N1): the stamp also refuses a fragment with edits not added, so it never removes a fragment whose latest text git does not have; DEVSPEC 30.4 (fragment), TESTSPEC section 11.
- [X] T027 Second review N2: `AGENTS.md` and `docs/specs/changes/README.md` say `specs:check` and `specs:stamp` read what is staged, so `git add` first.
- [X] T028 Fix T014: the section 7 entry gives its block counts as of its run (`6f74872`) and the count after the reviews' fixes.

## Dependencies

T001 → T002 → T003 → T004 → T005; T006 after T003; T007 → T008 → T009; T011 and T012 after T001 to T009; T013, then
T014 last. T010 waits for a person.
