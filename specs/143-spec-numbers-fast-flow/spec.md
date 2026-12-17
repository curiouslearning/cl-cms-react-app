# Feature Specification: Spec documents' numbers set at merge, fast mode by default, CI the one full run (web half of issues #137 and #143)

**Feature Branch**: `143-spec-numbers-fast-flow` (from `origin/develop` at `42c05b7`)

**Created**: 2026-12-18

**Status**: Ready (clarified and analysed by the agent from the two issues, the API's finished versions, the web
constitution, `AGENTS.md`, `CLAUDE.md` and the living documents; see Clarifications). Two NON-NEGOTIABLE wordings
(Principles IV and VIII) await a person's approval (T010).

**Input**: two workflow issues in curiouslearning/cl-cms-express-api, already done in the API (its
`specs/137-spec-numbers-at-merge` and `specs/143-ci-one-full-run`, branch `143-ci-one-full-run` at `7af38f2`):

- **#137** "Spec documents: set version numbers and test counts at merge, by script": every branch edits the same
  lines of `docs/specs/` (the `**Status:**` version, the TESTSPEC's counts, the end of each change log), so two open
  branches always conflict there. Change-log lines become fragment files, counts come from a script, and the version
  is taken when the branch is brought up to date for merging.
- **#143** "Workflow: CI is the one full test run; more agents at once": fast mode becomes the default at every commit,
  CI on the pull request is the branch's one full run, the full local run moves into the release workflow's check
  step, and up to five agents work at once with at most two heavy jobs.

**Issues**: #137 and #143 in curiouslearning/cl-cms-express-api. The folder takes #143's number; #137 has no web folder
of its own (one branch carries both, as asked).

**Requirements touched**: none. Workflow tooling and rules, not product behaviour: no requirement (R-01…) and no
screen changes, so the PRD and the UISPEC are unchanged.

**Scope**: this repository: the spec-documents engine and its settings (`src/build/specDocs.ts`,
`src/build/specDocsConfig.ts`), the entry `scripts/specs.mjs` (`npm run specs:stamp`, `npm run specs:check`), the
`verify` CI job, `docs/specs/changes/`, the rules in the constitution, `AGENTS.md`, `CLAUDE.md`, `README.md`,
`env.README.md` and the tasks template, and the DEVSPEC and TESTSPEC sections that describe them.

## Clarifications

### Session 2026-12-18 (clarify, answered by the agent)

- Q: Where do the engine and its tests live? → A: **The web repository's pattern for build tooling**: the logic is
  plain, erasable TypeScript in `src/build/` (like `chunkGraph.ts`), tested by colocated spec files, and a thin
  `scripts/*.mjs` entry runs it with Node's type stripping (like `scripts/initial-js.mjs`). Jest only looks under
  `src/` (`roots`), and the web repository has no `tsx`; so `src/build/specDocs.ts` (engine),
  `src/build/specDocsConfig.ts` (this repository's settings) and `scripts/specs.mjs` (git, files, arguments). The
  engine has no imports: the entry gives it a reader of the repository.
- Q: What can the script count in the web TESTSPEC? → A: **Section 3's inventory table, all of it**: each layer's spec
  files and `it`/`test` blocks (the grep pattern section 3 names, also with a type argument), the Total row, the mock
  row's `schema/` sub-count in its Where cell, and a new row for the `it.each`/`test.each` blocks (a number section 3
  gave in prose, "163 of the blocks are `it.each`"). Measured on `42c05b7`: every row matches the document (250 files,
  2425 blocks, 163 `it.each`) and every tracked spec file falls in exactly one layer.
- Q: And the per-section counts (sections 8 to 31)? → A: **They stay by hand.** They cannot be derived reliably for
  every section: section 8 and 15 are prose ("24 blocks", "`badge` 5, `button` 8, …"), section 13's rows hold several
  files and several counts ("8, 16, 9"), section 14 writes counts inline ("`lexicon.spec.ts` (25)"), and many cells
  carry notes ("1 (`it.each`, 9 pages)", "25 (40 tests at run time)", "n/a", "42 case lines"). The API's section-table
  writer (one row `| \`<file>\` | N |` per file and a `· N scenarios` heading) fits none of them, so the web copy
  leaves it out. Section 3's "42 case lines" of `scripts/ci/test-ci.sh` and its "No `.skip`, `.only`…" sentence also
  stay by hand (no pattern is written for the first).
- Q: Which section takes dated entries, like the API's section 42? → A: **Section 7, "Current pass count"**: a fragment
  `<issue>-testspec-7.md` holds one entry `**<title>.** <text>` (the text may hold a table), which the stamp puts at
  the top of section 7 as `**<title>, YYYY-MM-DD.** <text>`.
- Q: Which review fixes of the API are in from the start? → A: All of them: counts from the files git tracks only
  (`git ls-files`); the stamp date today in UTC (`--date` overrides); clear messages when git is not on the PATH and
  when git sees no repository (a worktree's `.git` outside a container's mount, or "dubious ownership"), naming
  `env.README.md`; a stamp refuses fragments of another issue than the branch's (from its name) unless `--all`;
  `--require-stamped` into `main`; only documents with a fragment change; hand edits checked in every document on a
  branch with fragments; CRLF and a sentence ending in `?` refused with what to do. "1 scenario" and
  `Example:`/`Scenario Template:` belong to the section-table writer, which the web copy does not have (Jest specs have
  no scenarios; blocks are `it`/`test` lines).
- Q: Does the CI run everything the local gates run? → A: **Yes.** `npm run verify` is lint → typecheck → test with
  coverage (the `jest-axe` accessibility checks are Jest specs) → build → size (the bundle budget), and the `verify` job
  runs exactly `npm run verify` with `CI=true`. `ci-scripts`, `workflows` and `image` add checks that do not run in
  `verify`. Only the hand-run checks (`npm run smoke:prod`, `scripts/web-image/check-server.mjs`, quickstart
  walk-throughs) run outside CI, and they were never gates (TESTSPEC section 34). Nothing to report as a blocker.
- Q: What are "the tests for the files a commit touches"? → A: **The touched folder's own tests**:
  `npx jest --maxWorkers=2 <folder>` for each `src/features/<name>` touched, and for any other file its own folder
  (`src/shared/ui`, `src/shared/api/http`, `src/app/layout`, `src/build`, …; Jest matches its subfolders too); a
  `scripts/*.mjs` file runs the specs of the `src/build` module it runs. A change to `.github/workflows/` also runs
  `src/app/workflows.spec.ts`, to `Dockerfile`, `docker/` or `.dockerignore` `src/app/webImage.spec.ts`, and to
  `package.json` or `jest.config.js` `src/app/gates.spec.ts`. Never `--findRelatedTests` (measured in research.md: a
  shared file's related specs are 50 to 131 of the 250, half the suite for `src/shared/api/http/transport.ts`).
- Q: What is a heavy job here? → A: **A full local run**: `CI=true npm run verify` in the gate container (the release
  check, or full local mode). The web has no Postgres, so the heavy job is counted by its container's name: each runs
  in a container named `cl-cms-gates-web-<issue>`; the heavy jobs on the machine are the running `cl-cms-gates-pg-*`
  (the API's) and `cl-cms-gates-web-*` containers (`docker ps --format '{{.Names}}'`), and a new one waits while two
  are up. Documents-only work never waits.
- Q: Does any NON-NEGOTIABLE principle need new wording? → A: **Yes, two, and they are left as they are for a person
  to approve** (T010): Principle IV's parenthesis says fast mode's full run happens at the end of the branch, before
  the review and again before the push; Principle VIII item 2 says the reviewer re-runs the quality gates. The
  proposed wording is in `plan.md` ("Pending approval"). Until a person approves, the two principles win where the
  rest of the constitution differs (constitution, Governance), and the Sync Impact Report says so. Principle III's
  "the TESTSPEC counts are updated to match" stays true (the stamp updates section 3's).
- Q: Constitution version? → A: **4.6.0, MINOR**: guidance materially expanded (fragments and the stamp; fast mode
  the default, CI the one full run, the release check step, machine load); no principle removed or redefined on this
  branch.
- Q: This branch starts under the old numbers rule but introduces the new one. Does it stamp? → A: **Not yet**: its
  document tasks write fragments (`docs/specs/changes/143-devspec.md`, `143-testspec.md`, `143-testspec-7.md`) and no
  version, date, trace target, count or change-log line. The stamp runs when a person says to merge `develop` into it.
  Until then its TESTSPEC fragment is pending, so `npm run specs:check` does not check the counts on this branch.
- Q: Which rules does this branch follow for its own checks? → A: **The current ones** (before this change merges):
  fast mode at each commit, as asked, and `CI=true npm run verify` once at the end, in the gate container.

### Session 2026-12-18 (analyze, answered by the agent)

- Q: The API's engine is meant to be copied unchanged. What differs? → A: Only what the web repository needs: no
  imports (the disk and git reader moves to the entry), no parameter property (`erasableSyntaxOnly`), no section-table
  writer (nothing in the web TESTSPEC fits it, see above), and the web's strict compiler flags. The fragment format,
  the messages, the stamp and the check are the API's.
- Q: The section 3 layer labels are the count rows' keys. → A: The Build layer's label gains "spec documents' numbers"
  (its folder now holds the engine); the config and the TESTSPEC change together by the end of the branch (T002,
  T012). Nothing runs `specs:check` on the real repository in `npm test` (as in the API: counts are written by the
  stamp, so a test commit is never red for a count).
- Q: Coverage: does every requirement have a task? → A: FR-001 to FR-006 in T001 to T006, FR-007 to FR-011 in T007 to
  T009, FR-012 in T010 (pending approval), FR-013 in T011 and T012.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Counts come from the code (Priority: P1)

An agent finishing a branch does not count spec files and blocks by hand: the stamp writes section 3's table, and CI
fails when the written counts differ from the code.

**Independent Test**: on a small repository, write a wrong count; the check names the row, the written value and the
counted one; the stamp (with a TESTSPEC fragment) rewrites it and the check passes.

**Acceptance Scenarios**:

1. **Given** spec files in several layers, **When** the counts are taken, **Then** each layer row gives its Where
   cell, its spec files and its blocks, the Total row their sums, and the `it.each` row the `it.each`/`test.each`
   blocks.
2. **Given** a TESTSPEC row with a wrong number, **When** the check runs, **Then** it fails naming the row and both
   values.
3. **Given** a pending TESTSPEC fragment, **When** the check runs, **Then** it does not check the counts.
4. **Given** this repository, **When** its tracked spec files are listed, **Then** each falls in exactly one layer.

### User Story 2 - Change-log lines are fragments (Priority: P1)

A branch adds `docs/specs/changes/<issue>-<document>.md` instead of appending to a change log.

**Acceptance Scenarios**:

1. **Given** `143-devspec.md` with `- A Person — Did a thing.`, **When** it is read, **Then** it is a DEVSPEC change
   by issue 143.
2. **Given** a badly named file, an unknown document, an empty file, a line without the em dash or full stop, a dated
   line, CRLF endings or a sentence ending in `?`, **When** the check runs, **Then** it fails naming the file (and
   line) and what to do.

### User Story 3 - The version is taken at merge (Priority: P1)

`npm run specs:stamp` gives each document with fragments its next version, the date (today in UTC), its trace
targets, the fragments' lines in its change log and its section 7 entries, and removes the fragments.

**Acceptance Scenarios**:

1. **Given** DEVSPEC v0.23 with one fragment, **When** stamped on 2026-12-18, **Then** its Status reads `v0.24 (Git
   Issue #143) · **Last updated:** 2026-12-18`, the line ends its change log, its trace targets cite the current
   versions, no other document changes and the fragment is gone.
2. **Given** two fragments for one document, **Then** one version up and both lines in issue order.
3. **Given** a stamped tree, **When** stamped again, **Then** nothing changes; `--dry-run` writes nothing.
4. **Given** a fragment of another issue than the branch's, **Then** the stamp refuses it unless `--all`.
5. **Given** counts that differ and no TESTSPEC fragment, **Then** the stamp refuses, naming the fragment to add.

### User Story 4 - Two branches merge one after the other with no conflict (Priority: P1)

**Acceptance Scenarios**:

1. **Given** two branches from one base that each change the DEVSPEC and TESTSPEC bodies, add a spec file and add
   fragments with a section 7 entry, **When** each merges the base, is stamped and merges in turn, **Then** no merge
   conflicts and the documents carry both versions' lines, both section 7 entries and the counts of both spec files.

### User Story 5 - CI enforces the stamp (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a pull request into `develop`, **When** `verify` runs, **Then** `npm run specs:check -- --base` the base
   runs first.
2. **Given** a pull request into `main` or a push to `main`, **Then** it runs with `--require-stamped`.

### User Story 6 - Fast mode by default, CI the one full run (Priority: P1)

The rules (constitution, `AGENTS.md`, `CLAUDE.md`, `README.md`, `env.README.md`, the tasks template, DEVSPEC and
TESTSPEC) say: fast mode at every commit; no end-of-branch full local run; CI on the pull request is the full run; a
red check is fixed one commit per failure, and after two fix pushes on the same check, or a flaky or infrastructure
failure, the agent stops and tells the person; the release's check step runs one full local run of `develop` in
Docker and the release pull request lists the results; up to five agents, at most two heavy jobs; documents-only work
never waits; the touched files' tests are the touched folder's own tests.

### Edge Cases

- CI is down: a person may ask for full local mode; `CI=true npm run verify` then runs at every commit.
- A branch under the old rule (versions or change logs edited by hand, no fragments) finishes under it and does not
  stamp; it writes its counts by hand as `npm run specs:check` gives them.
- `develop` moves after the stamp commit: `git revert` it, merge `develop`, stamp again.
- A fragment that reached `develop` unstamped: `--require-stamped` stops the release; a fix-up branch from `develop`
  stamps it with `--all`.
- A new top-level folder under `src/` with spec files: the config's test fails until it has a layer.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `npm run specs:stamp` writes section 3's count rows from the files git tracks.
- **FR-002**: A branch records each changed document's change-log lines in `docs/specs/changes/<issue>-<doc>.md`, and
  a section 7 entry in `<issue>-testspec-7.md`.
- **FR-003**: `npm run specs:stamp [-- --dry-run] [-- --all] [-- --date YYYY-MM-DD]` stamps as User Story 3 says; it is
  idempotent and writes nothing on any problem.
- **FR-004**: `npm run specs:check [-- --base <ref>] [-- --require-stamped]` fails on a malformed fragment or document,
  on counts that differ (unless a TESTSPEC fragment is pending and stamping is not required), with a base on a branch
  with fragments on a Status line or change log edited by hand, and with `--require-stamped` on any fragment left.
- **FR-005**: CI's `verify` job runs the check as User Story 5 says.
- **FR-006**: The engine takes its settings from one file; no new dependency.
- **FR-007**: Fast mode is the default at every commit; the touched files' tests are the touched folder's own tests,
  never `--findRelatedTests`.
- **FR-008**: There is no end-of-branch full local run; CI on the pull request is the full run; a red check is fixed
  one commit per failure; after two fix pushes on the same check, or a flaky or infrastructure failure, the agent
  stops and tells the person.
- **FR-009**: The release workflow's check step runs CI on the release pull request (with `--require-stamped`) and one
  full local run of `develop` in Docker; the release pull request lists both results.
- **FR-010**: Up to five agents; at most two heavy jobs, counted by their containers; documents-only work never waits.
- **FR-011**: Full local mode stays available when a person asks for it.
- **FR-012**: No NON-NEGOTIABLE principle is reworded without a person's approval; the proposed wording is reported.
- **FR-013**: The DEVSPEC and TESTSPEC sections that describe the gates and the script are updated, through fragments.

## Success Criteria *(mandatory)*

- **SC-001**: The two-branch test merges with 0 conflicts in `docs/specs/`.
- **SC-002**: Section 3's counts are written by one command; a wrong count fails CI naming it.
- **SC-003**: Every rule document says the same about where the full run happens (0 contradictions outside the two
  principles awaiting approval).

## Assumptions

- Authors write their own name in fragments, as in the change logs.
- The web documents keep the API's header lines (`**Status:** vX.Y (<note>) · **Last updated:** YYYY-MM-DD`,
  `**Trace targets:**`) and a numbered `Change log` section (true of all four on `42c05b7`).
