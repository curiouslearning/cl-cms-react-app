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

## Phase 2: Polish

Living documents and change log:

- [X] T002 Update `docs/specs/DEVSPEC.md` 8.1: the snapshot's source (the API at `98c013e`, whose `Error` enum lists
  every code the API sends); version, date, trace targets, change log.
- [X] T003 Update `docs/specs/TESTSPEC.md`: section 13 (5 blocks; the two error fixtures checked with their own codes,
  in place of the gap sentence), section 3 (`src/test/` 10 blocks, total 2313) and section 15 (`contractFixtures.spec.ts`
  5), recounted by grep; version, date, trace targets, change log. Section 7 follows the full run.
- [X] T004 `CHANGELOG.md`: an entry under `[Unreleased]` → Changed, with a link to this folder.

Independent review findings (2026-12-16; the review of the branch at `cc52b92` by a separate agent, read only:
nothing blocking). Each finding to fix is a task with its own commit:

- [X] T005 Fix T002 and T003 (finding 1): the PRD's and the UISPEC's trace lines name DEVSPEC and TESTSPEC v0.17.
- [X] T006 Fix this list (finding 2): the living documents, the change log and the review findings sit under Polish,
  followed by the pass count and `test-plan.md`.
- [X] T007 Fix the spec (finding 5): the old snapshot (`e776301`) had 24 codes, not 25.
- Not taken here: finding 4. HTTP spec files build error envelopes with codes the API never sends (`'VALIDATION'` in
  `http/words.spec.ts` and `http/graphemes.spec.ts`, `'RATE_LIMITED'` in `http/session.spec.ts`, `'X'` in
  `http/uploads.spec.ts`), and the fixture check sees only the fixture module's exports. That was so on `develop`
  before this branch and is outside this issue's web part (FR-004); it is a follow-up of its own.
- Finding 6 (T002 to T004's subjects are not in the imperative) needs no task: commits are not rewritten; the later
  subjects are imperative.

After `CI=true npm run verify` on the final head:

- [X] T008 Update `docs/specs/TESTSPEC.md` section 7 with that run, and drop the change-log sentence "Section 7 follows
  the branch's one full `verify`" (finding 7).
- [X] T009 Generate `specs/110-error-codes/test-plan.md` from `.specify/templates/test-plan-template.md` with the run's
  results (last task). Criteria without a case of their own give their reason in the matrix (finding 3): AS2's count
  and source line (the refresh is byte-identical to the script's output; the version case and AS1's two cases),
  AS3's red (a one-off run, recorded in T001's commit), AS4's absence (read in the source).
- [X] T010 Fix T008 and T009 (Bernhard's rule: the full test runs on the exact head that is pushed): TESTSPEC section 7,
  its change-log line and `test-plan.md` give the final verify's counts with no commit id. The full `verify` then runs
  on the head with this commit, and that head is pushed.

## Dependencies

T001 → T002 → T003 → T004 → T005 → T006 → T007 → T008 → T009 → T010 → `verify` on that head → push. One at a time (the team's load rule).
