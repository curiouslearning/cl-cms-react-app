---

description: "Tasks for the contract fixture check without its error-code workaround (Git Issue #110, web part)"
---

# Tasks: The contract fixture check without its error-code workaround (Git Issue #110)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Prerequisites**: the API branch `110-error-codes` at `98c013e` (checked out next to this one as
`cl-cms-express-api-110`)

**Tests**: MANDATORY (Constitution III). The task's red is run before its change: the deliberate case fails on the
refreshed snapshot, and the two error fixtures fail against the old one without the workaround.

## Format: `[ID] [P?] [Story] Description`

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(error-codes): <TaskID> <summary>`, body
  `Spec: specs/110-error-codes/tasks.md#<TaskID>`.
- Fast mode (the user's instruction for this work): each code commit runs `npm run lint`, `npm run typecheck` and the
  spec files of the files it touches (`npx jest --maxWorkers=2 <paths>`); a documents-only commit runs lint and the
  tests that read documents (`src/app/docs.spec.ts`, `indexHtml.spec.ts`, `architecture.spec.ts`). Each says so in a
  `Gates (fast mode): …` body line. `CI=true npm run verify` runs once at the end of the branch.

## Phase 1: User Story 1 - fixtures checked against the whole contract (P1)

- [X] T001 [US1] Refresh `src/test/contract/openapi-schemas.json` with `node scripts/contract/refresh-schemas.mjs --api
  ../cl-cms-express-api-110` (`98c013e`) and see "sets aside only the error codes the contract leaves out of its enum"
  fail. In `src/test/contractFixtures.spec.ts`, remove `CODES_MISSING_FROM_THE_ENUM`, `errorCodes`, `withoutGapCode`,
  their comment and that case, and check every fixture as it is; run it against the old snapshot and see the two error
  fixtures fail on the enum, then against the refreshed one and see it pass.

## Phase 2: Living documents and change log

- [X] T002 Update `docs/specs/DEVSPEC.md` 8.1: the snapshot's source (the API at `98c013e`, whose `Error` enum lists
  every code the API sends); version, date, trace targets, change log.
- [X] T003 Update `docs/specs/TESTSPEC.md`: section 13 (5 blocks; the two error fixtures checked with their own codes,
  in place of the gap sentence), section 3 (`src/test/` 10 blocks, total 2313) and section 15 (`contractFixtures.spec.ts`
  5), recounted by grep; version, date, trace targets, change log. Section 7 follows the full run.
- [X] T004 `CHANGELOG.md`: an entry under `[Unreleased]` → Changed, with a link to this folder.

## Independent review findings (2026-12-16)

- [X] T005 Fix T002 and T003 (finding 1): the PRD's and the UISPEC's trace lines name DEVSPEC and TESTSPEC v0.17.

## Phase 3: Polish

Run after the merge of the latest `develop`, the independent review and its fixes, and `CI=true npm run verify` on the
final head; their tasks are added here when they happen.

## Dependencies

T001 → T002 → T003 → T004. One at a time (the team's load rule).
