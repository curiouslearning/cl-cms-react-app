# Feature Specification: Cleanup after the 23 Dec release, web part (Git Issue #172)

**Feature Branch**: `172-release-cleanup-web` (from `origin/develop` at `ae8a143`)

**Created**: 2026-12-28

**Status**: Ready (clarified)

**Input**: Git Issue #172 in curiouslearning/cl-cms-express-api, "Cleanup after the 23 Dec release": the small
follow-ups from the release of 23 December, with no change to what users see. Its web parts: refresh the contract
snapshot, split the slowest accessibility test file so it runs in parallel, and correct the stale comment in the
permissions model. Its API parts are the API repository's `specs/172-release-cleanup`.

**Issue**: #172 in curiouslearning/cl-cms-express-api; the folder number matches it. Hardening, not a roadmap stage.

**Requirements touched**: none changes. R-41 (the client follows the API's contract), R-46 (zero automated accessibility
violations) and R-02 (the roles) are proved as before.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The contract snapshot is the API's own (Priority: P1)

A developer changes a fixture and trusts the snapshot to refuse what the API would not send. Today the snapshot was
merged by hand from two branches and lacks the audit log's current entry shapes.

**Independent Test**: refresh it from the API's `develop`; the fixture check passes.

**Acceptance Scenarios**:

1. **Given** the API's `develop` at `2f02af71`, **When** the refresh script runs, **Then** the committed snapshot is
   exactly its output, naming one source commit, and every fixture still passes.

### User Story 2 - The accessibility checks finish sooner (Priority: P2)

A developer waits for CI. Jest gives a file to one worker, so one long file holds the run while other workers are idle.

**Independent Test**: run `src/app/a11y*` before and after at two workers.

**Acceptance Scenarios**:

1. **Given** the slowest file, `a11y.spec.tsx` (56 tests), **When** it is split, **Then** the same 56 tests, by the same
   full names, run in three files, and the suite still has 134 tests.
2. **Given** the split, **When** the suite runs, **Then** no file takes as long as the old one did.

### User Story 3 - The permissions model says what is true (Priority: P3)

1. **Given** `permissions.ts`, **When** a developer reads it, **Then** the comment on who may change content is on
   `canEdit`, and does not say that contributors upload.

### Edge Cases

- A test name used in two files: Jest reports by file, so a clash is harmless; none is introduced.
- A new page: still added to `SECTIONS` in `src/test/a11y.tsx`, which this change does not split.

## Requirements *(mandatory)*

- **FR-001**: `src/test/contract/openapi-schemas.json` MUST be the script's output for the API's contract, unedited (`develop` in T001,
  this issue's API branch since T009).
- **FR-002**: The tests of `a11y.spec.tsx` MUST keep their bodies, full names and 30 s limit; none is added or removed.
- **FR-003**: The comment MUST match the code and Git Issue #83 (a contributor signed in does not upload).
- **FR-004**: No file the app ships MAY change behaviour; `permissions.ts` changes a comment only.

## Success Criteria *(mandatory)*

- **SC-001**: 134 tests in the accessibility suite before and after.
- **SC-002**: The longest accessibility file takes at most about half of what `a11y.spec.tsx` took, on the same machine.

## Clarifications

### Session 2026-12-28 (clarify, answered by the agent)

- Q: Which file is the slowest? → A: `a11y.spec.tsx`: 69.3 s against 27 to 28.5 s for each role's file (gate container,
  two workers, 28 December). The role files are not split.
- Q: Where is it cut? → A: By screen, near thirds by measured time: the language library (17 tests, about 32 s) in
  `a11y.library.spec.tsx`; the editor forms, a content and the language selects' names (11 tests, about 19 s) in
  `a11y.forms.spec.tsx`; the rest (28 tests, about 16 s) stays in `a11y.spec.tsx`.
- Q: From which API commit is the snapshot? → A: `develop`, not this issue's API branch, whose only contract change is
  one description outside the schemas.
  **Changed after the review of 28 December** (T009): the API branch now quotes the schema descriptions that YAML cut at a
  comma, so the snapshot comes from that branch, at `72cbfde9`.
- Q: Does the comment's correction need a test? → A: No; `permissions.spec.ts` already proves the rule.
- Q: Does AGENTS.md change? → A: No. What it says of `a11y.spec.tsx` (it takes only checks that are not a sweep over the
  roles) stays true.

### Session 2026-12-28 (analyze, answered by the agent)

- Q: Does every requirement have a task? → A: FR-001 in T001, FR-002 in T002, FR-003 in T003; FR-004 is checked by the
  diff. No CRITICAL finding.
