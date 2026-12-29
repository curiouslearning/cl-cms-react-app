# Tasks: Offer the rollback to the live revision after a later attempt

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: MANDATORY. Each task's `it(...)` cases are written first and seen failing before the task's code.

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(182-rollback-after-failed-publish): <TaskID>
  <summary>`, body `Spec: specs/182-rollback-after-failed-publish/tasks.md#<TaskID>`,
  `Refs curiouslearning/cl-cms-express-api#182`, `Gates (fast mode): …`, then the `Co-Authored-By` trailer.
- Source comments say "Git Issue 182", never "#" and the number.

No setup or foundational phase: nothing is installed or shared.

## Phase 1: User Story 2, the sample data's rule (the page's tests need it)

**Independent test**: `npx jest src/shared/api/mock/revisions.spec.ts`

- [X] T001 [US2] The mock's rollback refuses the live revision only when nothing was attempted after it, and answers
  `PUBLISH_RUNNING` while a publish runs (FR-005): `src/shared/api/mock/revisions.ts` and `revisions.spec.ts`.

## Phase 2: User Story 1, the button (MVP with T001)

**Independent test**: `npx jest src/features/publish`

- [X] T002 [US1] `laterAttempt`, `laterAttemptReason` and `rollbackDescription`, and the button, its reason and the
  confirmation on the page (FR-001 to FR-004): `src/features/publish/model/rollbackOutcome.ts`,
  `components/PublishPage.tsx`, and the cases in `model/rollbackOutcome.spec.ts` and `components/PublishHistory.spec.tsx`
  (offered with its reason and rolled back, appears after a failed publish, not offered when newest, not for a
  contributor, no accessibility violation). Depends on T001.

## Phase 3: Polish

- [X] T003 [P] DEVSPEC: section 21's history and rollback; fragment `docs/specs/changes/182-devspec.md`.
- [X] T004 [P] UISPEC: S27's history, the confirmation and an acceptance criterion; fragment `182-uispec.md`.
- [X] T005 [P] TESTSPEC: the per-section counts and checks of the touched spec files; fragment `182-testspec.md`.
- [X] T006 [P] `CHANGELOG.md` under Unreleased.
- [X] T007 `test-plan.md`, with the full run's and the browser check's results, and TESTSPEC section 7's entry in
  fragment `182-testspec-7.md`.

## Phase 4: The independent review

`develop` is merged first (WEB-6, a merge commit, no task).

- [X] T008 (WEB-2) `laterAttempt` finds nothing when the history's newest revision is published: it is live itself.
- [X] T009 (WEB-3) While the later attempt runs, the reason is "Revision <n> is still running."; the sample data lists a
  running publish in the history, as the API does; "Check again" reads the history too.
- [X] T010 (WEB-1) Before the confirmation the page reads the live revision and the newest attempt again; when either
  changed, it opens nothing, says so and shows the current data.
- [X] T011 (WEB-4) The live revision beyond the loaded history: the reason and where to find it, in "Live revision".
- [X] T012 (WEB-5) UISPEC S27: T008 to T011, and the paragraph re-wrapped.
- [X] T013 DEVSPEC section 21, the changelog and their fragments.
- [X] T014 TESTSPEC counts and its fragment.
- [X] T015 The full `verify` again: `test-plan.md` and `182-testspec-7.md`.

## Phase 5: The second review

- [X] T016 (M1) The confirmation doesn't open when the editor left the page while it read what is live.
- [X] T017 (M2) "Is still running" only for the attempt the live status names; one past the API's 10-minute limit gets the
  other reason.
- [X] T018 (L1) The last message goes before the page reads what is live again, so a repeated refusal is announced.
- [X] T019 (L2) The buttons are disabled while the page reads what is live.
- [X] T020 (L4) When the refusal's reload fails and the buttons go, the focus moves to the "Live revision" heading.
- [X] T021 (L3) "Roll back to this" waits until the page's own last action shows in the history.
- [X] T022 UISPEC S27 and DEVSPEC section 21.
- [X] T023 TESTSPEC counts.
- [ ] T024 The full `verify` again: `test-plan.md` and `182-testspec-7.md`.

Left for an issue of its own: the API taking the live number the editor saw, and refusing when it changed. The page's
check cannot close the time between it and the rollback.

The PRD is unchanged: its row for R-34 names the requirement only; the API's PRD holds the words.
