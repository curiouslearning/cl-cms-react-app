# Test Plan: Publish page: preview, history and rollback

**Feature**: `specs/025-publish-history/` | **Branch**: `claude/clt-222-publish-history-b010e9` | **Date**: 2026-12-02
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (after CI's full `npm run verify` and the review fixes)

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the preview (changes by language, problems), "Nothing to publish" on Publish, the confirm's counts.
- US2: "Rollback of revision N" and the rollback banner; the history, newest first, paged.
- US3: "Roll back to this" for editors, its confirmation, success and refusals (missing apps for `MISSING_FILES`).
- The client (`preview`, `list`, `get`, `rollback`, `rollbackOf`) over HTTP and in the mock.

### Out of scope

- The real API: tested against the contract (PR #28, now merged; re-checked against express-api `origin/main` on
  2026-12-04, unchanged) and the mock. Not yet tried against test's deployed API (§5).
- A screen for one revision's files and JSON (no acceptance criterion; client and mock only).
- Deleting the old delivery code (CLT-221).

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event, jest-axe | `src/features/publish/components/PublishHistory.spec.tsx` (spec 021's `PublishPage.spec.tsx` still passes) |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/publish/model/{previewWords,rollbackOutcome}.spec.ts` |
| Client                     | Jest, `fakeFetch`                               | `src/shared/api/http/revisions.spec.ts`, `createHttpApi.spec.ts`, `revisionErrors.spec.ts` |
| Mock                       | Jest                                            | `src/shared/api/mock/revisions.spec.ts`          |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npx oxlint <changed files>` |
| Build, size, full suite    | `npm run verify`                                | CI on the PR (fast mode, see §6)                 |

**Environments**: Node 24.2, jsdom (automated, on the host). Manual: not run (see §5).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | AC1 changes grouped by language, then problems | `PublishHistory.spec.tsx` → "lists the changes by language, then the problems (AC1, AC8 preview with changes)" | `RevisionPreview.tsx` | ✅ Pass |
| US1 | AC1 the mock's computed preview | → "previews the mock data against the live revision: an added language and added apps" | `mock/revisions.ts` | ✅ Pass |
| US1 | FR-002 compared with nothing yet | → "says it compares with nothing before the first publish" | `previewWords.ts` | ✅ Pass |
| US1 | AC2 nothing to publish | → "disables Publish with "Nothing to publish" when nothing would change (AC2, AC8 nothing to publish)" | `PublishPage.tsx` | ✅ Pass |
| US1 | AC3 confirm counts | → "says in the confirmation how many languages and apps will be live (AC3)" | `PublishPage.tsx` | ✅ Pass |
| US1 | I3 preview unreadable | → "says when the preview could not be read, keeps Publish with the plain confirmation, …" | `PublishPage.tsx` | ✅ Pass |
| US1 | I11 read again after publish | → "reads the preview again after a publish: nothing left to publish (I11)"; "reads the history again after a publish (I11)" | `PublishPage.tsx` | ✅ Pass |
| US2 | AC4 rollback banner | → "says the live revision is a rollback, and warns what the next Publish publishes (AC4, AC8 rollback banner)"; "shows no banner when …" | `RollbackBanner.tsx`, `LiveRevision.tsx` | ✅ Pass |
| US2 | AC5 history fields and order | → "lists the revisions newest first with number, who, when, summary and state; marks the live one (AC5)"; "says which revision a rollback put back" | `RevisionHistory.tsx` | ✅ Pass |
| US2 | I12 paging | → "shows 20 revisions, then the next ones on "Show more revisions" (I12)" | `useRevisionHistory.ts` | ✅ Pass |
| US3 | AC5 "Roll back to this" on older successful revisions | → "offers "Roll back to this" to editors on older published revisions only (AC5)" | `PublishPage.tsx` | ✅ Pass |
| US3 | AC5 confirm | → "asks to confirm, naming the revision and its counts; cancelling sends nothing (AC5)" | `PublishPage.tsx` | ✅ Pass |
| US3 | AC8 rollback | → "rolls back, says so, and shows the rollback as live everywhere on the page (AC5, AC8 rollback)" | `PublishPage.tsx`, `RollbackResult.tsx` | ✅ Pass |
| US3 | AC6 refused rollback lists missing apps | → "lists the missing apps when the rollback is refused for missing files, … (AC6, AC8 refused rollback)" | `RollbackResult.tsx`, `rollbackOutcome.ts` | ✅ Pass |
| US3 | I10 restored inactive language | → "shows a rollback that restored a language that is not active" | `RollbackResult.tsx` | ✅ Pass |
| US3 | I9 other refusals | `rollbackOutcome.spec.ts` → "says %j plainly, …" (7 codes), part-way, taken over, no answer, other; page: "says plainly when another publish is running" | `rollbackOutcome.ts` | ✅ Pass |
| all | AC7 read-only users | → "shows the preview to a contributor without Publish (AC7)"; "shows a contributor the history without "Roll back to this" (AC7)"; "shows the banner to a contributor too, …" | `PublishPage.tsx` | ✅ Pass |
| all | FR-020 jest-axe | → the four "has no accessibility violations …" tests; `src/app/a11y.spec.tsx` `/publish` for every role | all | ✅ Pass |
| all | FR-021 client | `http/revisions.spec.ts` (spec 025 block), `createHttpApi.spec.ts` rows, `mock/revisions.spec.ts` (spec 025 block), `revisionErrors.spec.ts` (`readRollbackError`) | `src/shared/api` | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Revision without `rollbackOf` (API before spec 036) | `http/revisions.spec.ts` → "reads a revision sent without rollbackOf …" | ✅ |
| Unknown problem code | `http/revisions.spec.ts` → "keeps an unknown problem code by its code"; `previewWords.spec.ts` | ✅ |
| History read fails | `PublishHistory.spec.tsx` → "says when the history could not be read, …" | ✅ |
| One action at a time | → "does one thing at a time: …"; "disables "Roll back to this" while a publish is running" | ✅ |
| Target refusals (404, not published, live), running, contributor | `mock/revisions.spec.ts` → "refuses a rollback to %i …", "refuses a rollback while a publish runs, and to a contributor" | ✅ |
| Malformed rollback details | `revisionErrors.spec.ts` → "tolerates malformed target details" | ✅ |
| Missing file without an app | `rollbackOutcome.spec.ts` → "groups the missing files by app and language, …" | ✅ |

## 5. Manual & Exploratory Checklist

Not run in this session (fast mode, no browser pass). For the reviewer, with `npm run dev` (quickstart.md):

- [ ] Keyboard only: Publish, "Roll back to this", "Show more revisions", the confirm dialogs
- [ ] Screen reader: the rollback success is announced; a refusal is an alert; "Roll back to this: revision N" names
- [ ] Contrast of the amber banner and problems in light and dark themes
- [ ] Layout at 360px: history rows wrap, buttons stay reachable
- [ ] Against test's API (PR #28 is merged and deployed to test)

## 6. Results

Temporary fast mode (agreed by George for this card): per commit, `npm run typecheck`, `npx oxlint <changed files>`
and targeted Jest; the full `npm run verify` (lint, typecheck, test, build, size) runs in CI on the PR.

| Gate | Result | Notes |
| ---- | ------ | ----- |
| typecheck | ✅ | `tsc -b` clean |
| lint | ✅ | every file the branch changes |
| test (targeted) | ✅ 1415/1415 (88 suites, after merging main and T021) | `src/features/publish`, `src/features/inventory`, `src/features/languages`, `src/shared/api`, `src/app/a11y.spec.tsx`, `src/app/App.spec.tsx` |
| build, size, full suite | ⏳ | CI |

Coverage: not run (fast mode).

### Independent code review (2026-12-02)

A separate review agent read the branch against the ticket, the contract and the constitution: no critical or high
findings; REQUEST CHANGES on three medium ones. Fixed as their own tasks:

- T012 (M1) "Nothing to publish" no longer claims the live revision is current when no language can be published.
- T013 (M2) after an action the history keeps the pages loaded with "Show more" and the focus on their buttons.
- T014 (M3) the last "Show more" moves focus to the first revision it loaded.
- T015 (L1, L2) wording for a running target and a failed attempt's number.
- T016 (L5, nits) `role="list"` on the unstyled history list; app changes in words; unique keys.
- T017 (L6) the mock refuses a rollback to a revision without stored files, as the API does.
- T018 (T1, T2, axe gaps) the page tests wait for the states they name; editor buttons pass axe for both editor roles.
- T019 (L3) "Refresh preview".

Left, with the reason:

- M4 (process): `Revision.rollbackOf` and the mock's `RevisionsRecord` fields are required, as the contract makes
  `rollbackOf` required; branches that build `Revision` literals or mock seeds add `rollbackOf: null` (and `error`,
  `files`, `preview`, `readFailures` in mock seeds) when they rebase, and `createHttpApi.spec.ts` counts are recounted.
  Said in the PR description.
- L4: a "Roll back to this" disabled by a running publish has no `aria-describedby`; the running publish is stated in
  the Live revision card just above. Small follow-up.
- T3: no page-level test for a late preview or history answer; `useAsync` ignores stale answers and has its own tests.
- The in-flight ref of the rollback isn't observable through the shared confirm (it shows one dialog either way); the
  double-activation test checks one dialog and one rollback.
- T021 (after merging main): #16's `liveItemIds` now follows a mock rollback to the target's versions.
- The mock records a failed rollback without a summary; the API keeps the target's. No screen depends on it.

## 7. Known Gaps & Risks

- Built against PR #28's contract; it merged unchanged (re-checked on 2026-12-04). Not yet run against test's API.
- The mock's preview diffs languages and apps only; pack, field and order changes and problems are covered with a
  staged preview.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer |      |      |          |
| Reviewer  |      |      |          |
