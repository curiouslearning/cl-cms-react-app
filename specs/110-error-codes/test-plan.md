# Test Plan: The contract fixture check without its error-code workaround

**Feature**: `specs/110-error-codes/` | **Branch**: `110-error-codes` | **Date**: 2026-12-16
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the committed snapshot of the API contract's schemas refreshed from the API at `98c013e` (Git Issue #110's API
  branch, whose `Error` enum lists the 44 codes the API sends), and the fixture check with no error code set aside.

### Out of scope

- The API's list of codes and its own check: the API's pull request (`specs/110-error-codes/` in cl-cms-express-api).
- Any product change: the client already handles the codes concerned; no screen, decoder or fixture changes.
- Error envelopes built inside HTTP spec files (outside the fixture module): some use codes the API never sends
  (`'VALIDATION'`, `'RATE_LIMITED'`, `'X'`). On `develop` before this branch; a follow-up of its own (review finding 4).
- A test against a running API (still by hand, TESTSPEC section 35).

## 2. Test Approach

| Level                      | Tooling                                          | Location                                         |
| -------------------------- | ------------------------------------------------ | ------------------------------------------------ |
| Contract fixtures          | Jest + Ajv (2020-12) over the committed snapshot | `src/test/contractFixtures.spec.ts`              |
| Snapshot refresh           | `scripts/contract/refresh-schemas.mjs` (spec 076) | `src/test/contract/openapi-schemas.json`        |
| Static analysis            | `tsc -b` (strict), oxlint                        | `npm run typecheck`, `npm run lint`              |
| Build and size             | Vite production build, `scripts/initial-js.mjs`  | `npm run build`, `npm run size`                  |
| Manual / exploratory       | None needed: no screen changes (see §5)          | n/a                                              |

**Environments**: Node 22 in the gate container (`node:22-bookworm-slim`, Linux, WSL), jsdom (automated).

## 3. Traceability Matrix

| Story | Acceptance criterion (Given/When/Then) | Spec file → test name | Target file | Status |
| ----- | -------------------------------------- | --------------------- | ----------- | ------ |
| US1 | AS1: with the refreshed snapshot, every fixture is valid and the two error fixtures are checked with their own codes | `contractFixtures.spec.ts` → "%s is a valid %s" (39 fixtures), among them "schemaFetchFailedJson is a valid Error" and "contentInvalidJson is a valid Error" | `src/test/contractFixtures.ts`, the snapshot | ✅ Pass |
| US1 | AS2: the refreshed snapshot's `Error` enum lists the 44 codes, among them `SCHEMA_FETCH_FAILED` and `CONTENT_INVALID`; it names `98c013e` and version `0.4.0` | `contractFixtures.spec.ts` → "name the contract version of the snapshot they are checked against" (the version), and AS1's two error cases (the two codes). The count and the source line have no case of their own: the snapshot is the refresh script's output, and the independent review rebuilt it from `98c013e` byte for byte; the API's contract test holds its enum to the codes it sends | `src/test/contract/openapi-schemas.json` | ✅ Pass (count and source: checked by the review) |
| US1 | AS3: with the old snapshot (24 codes) and no workaround, the two error fixtures fail | No standing case: it is this change's red step, run once in T001 (`5b9b787`: both failed with "/error/code must be equal to one of the allowed values") and again by the independent review; a standing case would have to keep the old snapshot | `src/test/contractFixtures.spec.ts` | ✅ Seen red (one-off) |
| US1 | AS4: no code is set aside in the check's source | No case: an absence in the source, read there (no `CODES_MISSING_FROM_THE_ENUM`, `withoutGapCode` or `errorCodes` in `src/`); its effect is held by AS1's cases, since a wrong code in an error fixture now fails (the review's mutation: `NOT_A_CODE` failed) | `src/test/contractFixtures.spec.ts` | ✅ Checked by reading |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Another fixture refused by the refreshed schemas | "%s is a valid %s": none refused (43 of 43) | ✅ |
| The contract version moved | "name the contract version of the snapshot they are checked against": still `0.4.0` | ✅ |
| A fixture that breaks its schema, or carries a property its schema does not declare | "refuses a fixture that breaks its schema", "refuses a property the schema does not declare, at the top, nested, and in a composed object" (unchanged) | ✅ |
| The API branch changes its contract before merging | By hand: `git log 98c013e..` on the API branch touches no `docs/openapi.yaml` (checked at its pushed head `3b57be4`); otherwise the snapshot is refreshed again as a new task | ✅ (checked) |

## 5. Manual & Exploratory Checklist

- Not applicable: no screen, route, dialog or component changes, so keyboard, screen reader, contrast, responsive and
  cross-browser checks have nothing new to cover.
- [x] The snapshot refresh run by hand from the API worktree: "contract v0.4.0 (146 schemas) from 98c013e".

## 6. Results

### Latest `npm run verify`

`CI=true npm run verify` on `b05d908` (the branch's head after the independent review's fixes; T008 and T009 change
only documents), 2026-12-16, in the gate container, about 6½ minutes:

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | 0 warnings, 0 errors |
| typecheck   | ✅      |       |
| test        | ✅ 5461/5461 tests passed, 244/244 suites | `develop`: 5462 (the removed guard case) |
| build       | ✅      |       |
| size        | ✅ 138.34 kB gzip initial JS (budget 150 kB) | 80 chunks, no cycles |

### Coverage (`npm run test:coverage`, within `verify`)

| Scope        | Statements | Branches | Functions | Lines  |
| ------------ | ---------- | -------- | --------- | ------ |
| All files    | 94.32%     | 87.15%   | 96.74%    | 96.15% |

This change touches only test files and test data (`src/test/` is outside coverage), so the figures equal `develop`'s.

## 7. Known Gaps & Risks

- Error envelopes built inside HTTP spec files are not checked against the contract, and four use codes the API never
  sends (section 1, out of scope): a follow-up.
- The snapshot is refreshed by hand when the contract changes (TESTSPEC section 35).
- The snapshot names `98c013e`, a commit of the API's pull request: merge the API's pull request first (with a merge
  commit, which keeps `98c013e` in `develop`).

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Bernhard Cena (with Claude Code) | 2026-12-16 | Ready |
| Reviewer  | Independent review (a separate agent, read only) | 2026-12-16 | Nothing blocking; findings 1, 2, 3, 5 and 7 fixed (T005 to T009), 4 a follow-up, 6 no task |
| Reviewer  | Person reviewing the pull request | | |
