# Test Plan: Web test gates and checks

**Feature**: `specs/076-web-test-gates/` | **Branch**: `issue-76` | **Date**: 2026-12-11
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the 80% coverage floor in `npm run verify`, test helpers left out of coverage.
- US2: the contract fixtures checked against a committed snapshot of the API contract's schemas (v0.4.0), the refresh
  script, the version named by the fixtures, decoders and client.
- US3: the `shared/` and `model/` import rules of constitution II, and the three hooks moved out of `model/`.
- US4: visible focus on four more pages, the Upload content page's own spec, spec 025's hand-run checks, the web image
  check count.

### Out of scope

- A CI workflow change: CI's `verify` job runs `npm run verify`, which now collects coverage; no job was added.
- The real web image run (no Docker daemon in this environment); only the count of its checks was confirmed.
- The contract's own gap (two error codes missing from its `Error` enum): reported for the API repo, not changed here.

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Gate configuration         | Jest, reading `package.json` and `jest.config.js` | `src/app/gates.spec.ts`                        |
| Contract fixtures          | Jest + Ajv (2020-12) over the committed snapshot | `src/test/contractFixtures.spec.ts`             |
| Import rules               | Jest, scanning every non-spec source file       | `src/app/architecture.spec.ts`                   |
| Behavior (pages)           | Jest + React Testing Library + user-event       | `src/app/focus.spec.tsx`, `src/features/upload/components/UploadPage.spec.tsx` |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build and size             | Vite production build, `scripts/initial-js.mjs` | `npm run build`, `npm run size`                  |
| Manual / exploratory       | Chromium in the desktop app's browser pane, on the mock | [manual-checks.md](./manual-checks.md)   |

**Environments**: Node 22 on macOS, jsdom (automated); Chromium (manual).

## 3. Traceability Matrix

| Story | Acceptance criterion (Given/When/Then)         | Spec file → test name                           | Target file                | Status |
| ----- | ---------------------------------------------- | ----------------------------------------------- | -------------------------- | ------ |
| US1   | `verify` collects coverage and fails below 80% on any measure | `gates.spec.ts` → "runs lint, typecheck, test (with coverage), build and the size check, in that order", "fails a coverage run below 80% statements, branches, functions or lines (spec 076, US1)" | `package.json`, `jest.config.js` | ✅ Pass (red first: 3 failed) |
| US1   | The coverage report lists no test helper       | `gates.spec.ts` → "counts no spec file or test helper as source (spec 076, US1)" | `jest.config.js` | ✅ Pass |
| US2   | Every contract fixture is valid against its schema; a wrong field type fails | `contractFixtures.spec.ts` → "%s is a valid %s" (38 fixtures), "refuses a fixture that breaks its schema" | `src/test/contractFixtures.ts` | ✅ Pass (red first: 8 failed) |
| US2   | Fixtures, decoders and client name the snapshot's version (v0.4.0) | `contractFixtures.spec.ts` → "name the contract version of the snapshot they are checked against"; comments in `dto.ts`, `createHttpApi.ts` | `contractFixtures.ts` | ✅ Pass |
| US2   | The refresh script rewrites the snapshot from an API checkout | Run by hand: `node scripts/contract/refresh-schemas.mjs --api ../cl-cms-express-api` → "contract v0.4.0 (146 schemas) from 184feef" | `scripts/contract/refresh-schemas.mjs` | ✅ Pass (manual) |
| US3   | No `src/shared/` file reaches `features/` or `app/` | `architecture.spec.ts` → "shared/ imports neither features/ nor app/" and its rule table | the source tree | ✅ Pass |
| US3   | No `model/` file imports React, React DOM or React Router | `architecture.spec.ts` → "model/ files import no React, React DOM or React Router (hooks live in components/)" | `library/components/useAudioPlayback.ts`, `useFormAction.ts`, `requirements/components/useScope.ts` | ✅ Pass (red first: 3 offenders) |
| US4   | Every stop on Library, UI text, Game library and Upload content shows a ring | `focus.spec.tsx` → "%s as %s" (9 pages) | the pages | ✅ Pass (passed when written) |
| US4   | The Upload page loads its cards; reserving preselects; a failed load is an alert | `UploadPage.spec.tsx` → 4 cases | `UploadPage.tsx` | ✅ Pass (passed when written; fails with the core preselection removed) |
| US4   | Spec 025's runnable manual checks recorded     | Manual: [manual-checks.md](./manual-checks.md)  | Publish page               | ✅ Recorded (3 items not runnable) |
| US4   | The web image check count agrees with the script | Count by hand: 12 `check(` calls → 25 checks; `docs/deploy.md`, TESTSPEC §34 | docs | ✅ |

## 4. Edge Cases & Negative Tests

| Case                                   | Covered by                         | Status |
| -------------------------------------- | ---------------------------------- | ------ |
| A partial run is not held to the floor | `npx jest <paths>` (no coverage) passes in every fast-mode commit of this branch | ✅ |
| Fixtures carry fields the client ignores | `sessionUserJson.id`, `appSummaryJson.engineSlug`; `dto.spec.ts`, `apps.spec.ts` compare without them | ✅ |
| A broken fixture is refused            | `contractFixtures.spec.ts` → "refuses a fixture that breaks its schema" | ✅ |
| Error codes the contract's enum leaves out | `contractFixtures.spec.ts` → "sets aside only the error codes the contract leaves out of its enum" (fails once the API adds them) | ✅ |
| The rule predicates themselves         | `architecture.spec.ts` → the two `it.each` tables (14 rows) | ✅ |

## 5. Manual & Exploratory Checklist

From spec 025's list, run on the mock on 2026-12-11; details in [manual-checks.md](./manual-checks.md).

- [x] Keyboard-only navigation: Publish, "Roll back to this", the confirm dialogs (focus kept inside, Escape returns it)
- [ ] Keyboard-only: "Show more revisions" (the mock has under one page of revisions; covered by `PublishHistory.spec.tsx`)
- [ ] Screen reader (none here; roles and names read from the accessibility tree instead)
- [x] Color contrast of the amber banner and problems, light and dark (6.24:1 or more)
- [x] Responsive layout at 360px (no horizontal scroll, every button reachable)
- [ ] Against the test environment's API (needs the API's change deployed)

## 6. Results

### Latest `npm run verify` (its steps one after another, at `cbaeea5`)

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅ exit 0 | oxlint |
| typecheck   | ✅ exit 0 | `tsc -b` |
| test        | ✅ 233/233 suites, 5099/5099 tests | `npx jest --coverage --maxWorkers=2`, 115 s; above the 80% floor |
| build       | ✅ exit 0 | `tsc -b && vite build` |
| size        | ✅ 137.75 kB of 150 kB | initial JS, Vite's gzip sizes |

### Coverage (`npx jest --coverage`)

| Scope    | Statements | Branches | Functions | Lines |
| -------- | ---------- | -------- | --------- | ----- |
| `src/`   | 90.99%     | 83.23%   | 92.58%    | 92.95% |

## 7. Known Gaps & Risks

- Branches (83.23%) is 3.2 points above the floor; a large untested change can fail `verify` on it.
- The snapshot is refreshed by hand; a contract change the web is not told about is caught only at the next refresh.
- The API contract's `Error` enum lacks `SCHEMA_FETCH_FAILED` and `CONTENT_INVALID`, which its own responses name.
- The constitution's folder tree still lists hooks under `model/`, against its rule; left for a constitution amendment.
- The CI workflow is unchanged; coverage in CI has only been exercised locally until the pull request's run.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer |      |      |          |
