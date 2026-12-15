# Feature Specification: Web test gates and checks

**Feature Branch**: `issue-76` (stacked on `issue-44`, the removal of the old publishing model)

**Created**: 2026-12-11

**Status**: Ready (clarified by the agent from the issue, the constitution and the living documents; see Clarifications)

**Input**: Git Issue #76 "Web test gates and checks" (milestone Hardening): the web gate catches what the constitution
promises. No coverage threshold, and coverage counts test helpers outside `src/test/` as source; the fixtures and
decoders name contract v0.3.0 while the API is at v0.4.0, and no test compares the fixtures with the contract; the
architecture test does not check that `shared/` never imports `features/`, and two React hooks live in a `model/`
folder that should be plain TypeScript; visible focus is checked on 5 pages only and `UploadPage.tsx` has no test of
its own; the manual checks in `specs/025-publish-history/test-plan.md` were never run; `docs/deploy.md` says 25 web
image checks, 13 were found.

**Issue**: #76 in curiouslearning/cl-cms-express-api; the folder number matches it

**Requirements touched**: R-46 (web app resilience and accessibility: visible focus, the Upload page), R-41 (the
contract the client follows: the fixture check). No new id.

## Scope

Web app only (`cl-cms-react-app`): its test configuration, its gate script, its architecture test, test files, a
committed snapshot of the API contract's schemas and the documents that describe the gates. No product behaviour
changes; no workflow file changes (CI's `verify` job already runs `npm run verify`).

Out of scope: a test against a running API (still by hand); running the web image (Docker), which needs a Docker
daemon this change does not depend on; the screen-reader and real-API checks of spec 025 (they need assistive
technology and a deployed test API).

## Clarifications

### Analysis (speckit-analyze, 2026-12-11)

Every FR maps to a task (FR-001/002 → T001, FR-003/004 → T002, FR-005/006 → T003, FR-007 → T004, FR-008 → T005,
FR-009 → T006, T007); SC-004's nine pages are the five checked plus T004's four. No constitution conflict. Findings,
both LOW and settled before implementing: the plan named `test-plan.md` for the hand-run results while the tasks
named `manual-checks.md` (aligned: `manual-checks.md`, summarised in the test plan); the constitution's folder tree
lists hooks under `model/` against its own rule (reported, not changed here).

### Session 2026-12-11 (agent; answers taken from the issue, the constitution, the living documents and the code)

- Q: What coverage threshold, and where is it enforced? → A: **80% for statements, branches, functions and lines**,
  the API's own gate (the web is at about 91/83/93/93). It is set in the Jest configuration, so it holds wherever
  coverage is collected, and `npm run verify` runs the tests with coverage (`npm run test:coverage`) in place of
  `npm test`. Gate 3 of the constitution ("all spec files pass") still holds; the threshold is added to it. `npm test`
  alone stays fast and threshold-free, so a run of a few files never fails on global coverage.
- Q: Which files are "test helpers outside `src/test/`"? → A: `src/app/test/` (`renderApp`, `RouterSpy`) and
  `src/features/graphemes/components/testHosts.tsx`; any folder named `test/` and any `testHosts.tsx` are left out
  of coverage. The mock data layer (`src/shared/api/mock/`) is product code (it runs in development and in mock-mode
  builds) and stays counted.
- Q: How can a test compare the fixtures with the API contract when the contract lives in the other repository? →
  A: A JSON snapshot of the contract's `components.schemas` (OpenAPI 3.1, so JSON Schema 2020-12), with its version,
  is committed under `src/test/contract/`. A script regenerates it from an API checkout, using the API's own YAML
  reader, so the web gains no dependency. A spec validates every contract fixture against its schema with Ajv, which
  the web already depends on. A fixture that breaks the contract fails the gate; a contract change shows up as a diff
  of the snapshot when it is refreshed.
- Q: Where do the hooks that leave `model/` go? → A: Next to the components that use them, in `components/`, as
  `useChannelActions` and `useDeliveryActions` were. The constitution's tree lists hooks under `model/`, but its rule
  says `model/` is pure TypeScript with no React imports; the rule wins and the tree is left to a constitution
  amendment (not part of this change). The three are `useAudioPlayback` and `useFormAction` (library) and `useScope`
  (requirements, a React Router hook inside `model/requirements.ts`).
- Q: Which pages join the focus check? → A: The navigation pages not yet covered: Library, UI text, Game library and
  Upload content. The requirements screens stay out (they have no spec at all; a gap the TESTSPEC lists).
- Q: Spec 025's manual checks: which can be run here? → A: Keyboard-only use, the announcement and alert roles, the
  amber banner's contrast in light and dark, and the 360px layout, in a browser on the mock (`npm run dev`). A screen
  reader and the deployed test API are not available here; those two stay open. The results go in this feature's
  test plan and the TESTSPEC; spec 025's merged folder is not edited.
- Q: 25 web image checks or 13? → A: 25. `scripts/web-image/check-server.mjs` has 12 `check(` calls, several inside
  loops over 3 or 4 paths: 8 + 2 + 6 + 4 + 2 + 1 + 1 + 1 = 25 checks at run time (the "13" counted the function's own
  definition). The documents say both numbers so the next reader does not count again.

### Session 2026-12-11 (speckit-clarify scan)

- Q: Does adding the threshold to `verify` need a constitution amendment? → A: No. Gate 3 ("all spec files pass")
  still holds and the gate list is unchanged; coverage is an extra condition inside the test step. The constitution
  is left as it is, and its tree/rule mismatch about hooks in `model/` is reported, not amended, here.
- Q: Does collecting coverage in `verify` need a CI workflow change? → A: No. CI's `verify` job runs
  `npm run verify`; the full coverage run took 110 s locally with two workers.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The gate fails when coverage drops (Priority: P1)

**Why this priority**: the API holds 80%; the web has no floor, so coverage can fall with every change unnoticed.

**Independent Test**: the gate script and the Jest configuration are read by a spec; a coverage run below the floor
fails.

**Acceptance Scenarios**:

1. **Given** `npm run verify`, **When** it runs the tests, **Then** it collects coverage and fails below 80% for any
   of statements, branches, functions or lines.
2. **Given** the coverage report, **When** it lists source files, **Then** it lists no test helper (`src/test/`,
   any `test/` folder, `testHosts.tsx`) and no spec file.

---

### User Story 2 - The fixtures follow the API's contract (Priority: P1)

**Why this priority**: the HTTP specs prove the client against fixtures; fixtures that drift from the contract prove
nothing.

**Independent Test**: validate each contract fixture against the snapshot's schema.

**Acceptance Scenarios**:

1. **Given** the committed contract snapshot, **When** the fixture spec runs, **Then** every contract fixture is
   valid against the schema it stands for, and a fixture with a wrong field type fails.
2. **Given** the fixtures, the decoders and the HTTP client, **When** they name the contract version, **Then** they
   name the snapshot's version (v0.4.0).
3. **Given** an API checkout, **When** the refresh script runs, **Then** it rewrites the snapshot from that checkout's
   `docs/openapi.yaml`.

---

### User Story 3 - The architecture rules the constitution states are tested (Priority: P2)

**Acceptance Scenarios**:

1. **Given** any file under `src/shared/`, **When** its imports are read, **Then** none reaches `src/features/` or
   `src/app/`.
2. **Given** any file in a feature's `model/` folder, **When** its imports are read, **Then** none is React, React DOM
   or React Router.

---

### User Story 4 - Focus, the Upload page and the hand-run checks (Priority: P2)

**Acceptance Scenarios**:

1. **Given** the Library, UI text, Game library and Upload content pages, **When** a keyboard user tabs through each,
   **Then** every stop shows the focus ring.
2. **Given** the Upload content page, **When** it loads, **Then** it shows the reserve and upload cards; reserving an
   engine or core slug selects it in the matching upload card; a failed load shows the error.
3. **Given** spec 025's manual checklist, **When** it is run on the mock, **Then** each runnable item has a recorded
   result, and the ones that cannot be run here say why.
4. **Given** `docs/deploy.md` and the TESTSPEC, **When** they count the web image checks, **Then** they agree with
   the script (25 checks from 12 calls).

### Edge Cases

- A partial test run (`npm test -- <file>` or `npx jest <paths>`) is not held to the global threshold.
- The API sends fields the client ignores: the fixtures may carry them (they follow the contract, not the decoders).
- A schema with `additionalProperties: false`: a fixture field the contract does not list fails.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `npm run verify` MUST run the tests with coverage and fail below 80% statements, branches, functions or
  lines.
- **FR-002**: Coverage MUST NOT count spec files or test helpers (`src/test/`, any `test/` folder, `testHosts.tsx`).
- **FR-003**: Every contract fixture MUST be validated against the committed snapshot of the API contract's schemas;
  the snapshot MUST record its contract version, and the fixtures, decoders and client MUST name the same version.
- **FR-004**: A script MUST regenerate the snapshot from an API checkout without adding a web dependency.
- **FR-005**: The architecture spec MUST fail when a file under `src/shared/` imports from `src/features/` or
  `src/app/`, or when a `model/` file imports React, React DOM or React Router.
- **FR-006**: No feature `model/` folder MAY contain a React hook.
- **FR-007**: The focus spec MUST cover the Library, UI text, Game library and Upload content pages.
- **FR-008**: `UploadPage` MUST have its own spec.
- **FR-009**: Spec 025's runnable manual checks MUST be run and recorded; `docs/deploy.md` and the TESTSPEC MUST state
  the web image check count the script really has.

### Key Entities

- **Contract snapshot**: the API contract's version and its `components.schemas`, as JSON.

## Success Criteria *(mandatory)*

- **SC-001**: A change that lowers any coverage measure below 80% fails `npm run verify`.
- **SC-002**: 100% of the contract fixtures are checked against the contract on every run.
- **SC-003**: The architecture spec covers all four import rules of constitution Principle II.
- **SC-004**: Visible focus is checked on 9 pages instead of 5.
- **SC-005**: No document gives a web image check count that disagrees with the script.

## Assumptions

- The API's `docs/openapi.yaml` on its `main` (v0.4.0, commit `2cc80f2`) is the contract to snapshot.
- CI's `verify` job runs `npm run verify` unchanged, so the threshold reaches CI with no workflow change.
- The fixtures are corrected where the snapshot shows them wrong; the decoders change only if a fixture fix shows a
  real client bug.
