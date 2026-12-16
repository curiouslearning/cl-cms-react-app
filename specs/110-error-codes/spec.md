# Feature Specification: The contract fixture check without its error-code workaround

**Feature Branch**: `110-error-codes` (from `origin/develop` at `076e061`)

**Created**: 2026-12-16

**Status**: Ready (clarified by the agent from the issue, the API's change and the living documents; see Clarifications)

**Input**: Git Issue #110 "API contract: error codes missing from the list" (labels `api` and `web`), web part:
"refresh the contract snapshot and remove the workaround". The API's `Error` schema listed 25 of the 44 error codes it
sends; the fixture check (spec 076) sets two of them aside (`CODES_MISSING_FROM_THE_ENUM` in
`src/test/contractFixtures.spec.ts`) and has a case that fails on purpose once the contract lists them. The API's part
(`specs/110-error-codes/` in cl-cms-express-api, branch `110-error-codes`) adds the 19 missing codes.

**Issue**: #110 in curiouslearning/cl-cms-express-api; the folder number matches it

**Requirements touched**: R-41 (the OpenAPI contract the client follows: the fixture check). No new id.

## Scope

Web app only (`cl-cms-react-app`): the committed snapshot of the API contract's schemas, the fixture check and the
documents that describe them. No product behaviour changes: the client already handles the codes concerned
(`SCHEMA_FETCH_FAILED` and `IMPORT_FAILED` in the import dialog, `CONTENT_INVALID` with its reference problems, the
schema version and activation conflicts in `schemaErrors.ts`). No workflow change.

Out of scope: the API's list and its check (the API's pull request); a test against a running API (still by hand);
`CONTRACT_VERSION` (the contract stays at `0.4.0`).

## Clarifications

### Session 2026-12-16

Answered by the implementing agent (no human review stop, per `AGENTS.md`).

- Q: Which API commit does the snapshot come from? → A: The API branch `110-error-codes` at `98c013e`, the commit that
  adds the codes. Its pull request merges first, with a merge commit, so `develop` will hold `98c013e` and the snapshot
  names a commit `develop` has. If the API branch takes in `develop` again and the contract changes, the snapshot is
  refreshed again, as its own task.
- Q: What does the refresh bring besides the codes? → A: A trial refresh (2026-12-16) changed only the `Error` schema
  and one description: the 19 codes and the `code` property's new description, `PUBLISH_NOT_RECORDED` (API Git Issue
  #71, after the snapshot's `e776301`) and the reworded `schemaFetchedAt` description (API Git Issue #73). Version
  `0.4.0`, 146 schemas, no schema added or removed; no fixture is refused.
- Q: Is a new test needed to show the two error fixtures are checked with their real codes? → A: No. The existing
  cases "schemaFetchFailedJson is a valid Error" and "contentInvalidJson is a valid Error" check them once the
  workaround is gone; red is shown by running them against the old snapshot (both fail on the enum), then green on the
  new one. The case "sets aside only the error codes the contract leaves out of its enum" is removed with the code it
  tested, as the constitution asks.
- Q: Which living documents change? → A: The TESTSPEC (section 13's paragraph and block count, section 3's and 15's
  counts, and section 7 after the branch's one `verify`) and the DEVSPEC (8.1 names the snapshot's source commit),
  plus `CHANGELOG.md` and this folder's `test-plan.md`. The PRD and the UISPEC are unchanged apart from their trace
  lines, which name the DEVSPEC's and the TESTSPEC's new versions (independent review).

### Analysis (speckit-analyze, 2026-12-16)

Every FR maps to a task (FR-001 to FR-004 → T001, FR-005 → T002 to T004, then the pass count and `test-plan.md` after
the full run). No constitution conflict. One finding, LOW, settled before implementing: the brief this work started
from expected the DEVSPEC to stay unchanged, but its 8.1 names the snapshot's source commit (`e776301`), which this
change moves; the DEVSPEC gets a task.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The fixtures are checked against the whole contract (Priority: P1)

A developer of the web app relies on the fixture check to say when a fixture stops matching the API's contract. Today
two error fixtures are checked with their codes swapped for another, so a wrong code there would not be caught.

**Why this priority**: it is the web part of the issue; the workaround exists only because of the API's gap.

**Independent Test**: `npx jest --maxWorkers=2 src/test/contractFixtures.spec.ts`.

**Acceptance Scenarios**:

1. **Given** the snapshot refreshed from the API branch, **When** the fixture check runs, **Then** every fixture is
   valid against its schema and `schemaFetchFailedJson` and `contentInvalidJson` are checked with their own codes.
2. **Given** the refreshed snapshot, **When** it is read, **Then** its `Error` code enum lists the 44 codes, among them
   `SCHEMA_FETCH_FAILED` and `CONTENT_INVALID`, and it names its source commit (`98c013e`) and version `0.4.0`.
3. **Given** the old snapshot (25 codes) and no workaround, **When** the fixture check runs, **Then** the two error
   fixtures fail on the enum (the red of this change).
4. **Given** the fixture check, **When** its source is read, **Then** no code is set aside: `CODES_MISSING_FROM_THE_ENUM`,
   `withoutGapCode` and the case that guarded them are gone.

### Edge Cases

- A fixture other than the two error ones could be refused by the refreshed schemas: none is (trial refresh).
- The contract version could have moved: it did not, so `CONTRACT_VERSION` stays `0.4.0` and its case still passes.
- The API branch could change the contract again before merging: the snapshot is refreshed again as a new task.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `src/test/contract/openapi-schemas.json` MUST be refreshed with `node scripts/contract/refresh-schemas.mjs
  --api <the API branch's checkout>` from the API's `110-error-codes` at `98c013e`.
- **FR-002**: `src/test/contractFixtures.spec.ts` MUST check every fixture as it is, with no code set aside.
- **FR-003**: The case "sets aside only the error codes the contract leaves out of its enum" MUST be removed with the
  code it tested.
- **FR-004**: No fixture, decoder or product file changes unless the refreshed snapshot refuses a fixture (none does).
- **FR-005**: The TESTSPEC (3, 13, 15; 7 after the full run) and the DEVSPEC (8.1) MUST describe the result, and
  `CHANGELOG.md` MUST have an entry under `[Unreleased]`; the PRD and the UISPEC are unchanged apart from their trace
  lines.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The fixture check passes with all 39 fixtures checked as they are (43 tests, one fewer than before).
- **SC-002**: With the workaround removed and the old snapshot, the two error fixtures fail (seen in T001).
- **SC-003**: `CI=true npm run verify` passes on the branch's final head.

## Assumptions

- The API's pull request merges into `develop` before this one; this pull request says so.
- The trial refresh was put back before the spec commit; T001 refreshes again.
