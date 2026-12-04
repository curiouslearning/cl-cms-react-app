---

description: "Tasks for spec 025, the Publish page's preview, history and rollback (React)"
---

# Tasks: Publish page: preview, history and rollback

**Jira**: [CLT-222](https://curiouslearning.atlassian.net/browse/CLT-222)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/revisions-api.md](contracts/revisions-api.md), [quickstart.md](quickstart.md)

**Prerequisites**: branch `claude/clt-222-publish-history-b010e9` from `origin/main` (`3fd5b67`); the API's spec 036 on
PR #28 (branch `clt-220`, not merged).

**Tests**: MANDATORY (Constitution III, ticket AC8). Every task writes its `it(...)` cases first, runs them, sees them
fail, then implements (Red → Green).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1, US2, US3)

## Commits

- One task = one commit: the task's code, its tests, and its `[X]` in this file.
- Gates (temporary fast mode, plan.md): `npm run typecheck`, `npx oxlint <changed files>`, targeted `npx jest`; body
  line `Gates (fast mode): typecheck, lint on changed files, targeted tests <list>; full verify in CI`.
- Subject: `<type>(025-publish-history): <TaskID> <imperative summary>`; body line
  `Spec: specs/025-publish-history/tasks.md#<TaskID>`; trailer `Refs: CLT-222`.
- A fix to a committed task is a new task with the next free ID that names the task it fixes.

---

## Phase 1: Spec

- [X] T001 Spec artifacts in `specs/025-publish-history/` (spec, plan, research, data model, quickstart, contract copy,
  checklist, tasks), one `docs(025-publish-history)` commit.

## Phase 2: Foundational (client, mock, refusals)

- [X] T002 [US1, US2, US3] Client: types (`rollbackOf`, warning `langCode`, preview, list, detail) in
  `src/shared/api/types.ts`; `RevisionsApi.preview/list/get/rollback` in `src/shared/api/CmsApi.ts`; decoders and
  calls in `src/shared/api/http/revisions.ts`; fixtures in `src/test/contractFixtures.ts`; tests in
  `src/shared/api/http/revisions.spec.ts` and the four rows in `src/shared/api/http/createHttpApi.spec.ts` (rollback
  sent with no body, no `Authorization`; missing `rollbackOf` reads as null; `include=json` query). Stub the four calls
  in the mock (reject with 501) so the build stays typed; T003 implements them.
- [X] T003 [US1, US2, US3] Mock: `src/shared/api/mock/revisions.ts`, `db.ts`, `seed.ts`, `createMockApi.ts`: computed
  preview from languages and apps, `setPreview`, paged list with failure `error`, `get` (JSON for admins only),
  rollback with the API's checks (404, not published, live, running, editor-only), `rollbackOf`,
  `RESTORED_INACTIVE_LANGUAGE`, `failNextRevision` for rollbacks too, `failNextRevisionsRead(message, call)`. Tests in
  `src/shared/api/mock/revisions.spec.ts`.
- [X] T004 [US3] `readRollbackError` in `src/shared/api/revisionErrors.ts` (+ spec) and
  `src/features/publish/model/rollbackOutcome.ts` (+ spec): plain words for each rollback outcome, missing files
  grouped by app (AC6), success sentence (I10).
- [X] T005 [P] [US1] `src/features/publish/model/previewWords.ts` (+ spec): plain words for change kinds, drop reasons,
  pack changes, field lists and problems (I13).

## Phase 3: User Story 1 — preview and publish (P1)

- [X] T006 [US1] `RevisionPreview.tsx` and its wiring in `PublishPage.tsx`: the Preview card (compared revision,
  changes by language, problems, load failure with retry), Publish `aria-disabled` and described by "Nothing to
  publish", confirm with the counts (I3, I4), preview and history reloaded after a publish. Tests in
  `src/features/publish/components/PublishHistory.spec.tsx` (AC1, AC2, AC3, AC8 nothing to publish / preview with
  changes, axe).

## Phase 4: User Story 2 — history and rollback banner (P2)

- [X] T007 [US2] "Rollback of revision N" in `LiveRevision.tsx` and `RollbackBanner.tsx` wired in `PublishPage.tsx`
  (AC4, AC8 rollback banner, axe).
- [X] T008 [US2] `RevisionHistory.tsx` and its card on the page: newest first, number, who, when, summary, state,
  "Live", "Rollback of revision N", failure message, "Show more" (AC5, AC7, axe).

## Phase 5: User Story 3 — rollback (P2)

- [X] T009 [US3] "Roll back to this" for editors on older published revisions, confirmation, `RollbackResult.tsx`
  (success with warnings; refusals with missing apps), one action at a time, all reads reloaded after (AC5, AC6, AC7,
  AC8 rollback / refused rollback, axe).

## Phase 6: Polish

- [X] T010 `CHANGELOG.md` entry for spec 025.
- [X] T011 `specs/025-publish-history/test-plan.md` (from `.specify/templates/test-plan-template.md`).

## Phase 7: Review fixes (independent code review, 2026-12-02)

- [X] T012 Fix T006 (review M1): with nothing to publish because no language can be published, the preview says so
  instead of "the live revision already has the current content" (`RevisionPreview.tsx`, tests in
  `PublishHistory.spec.tsx`).
- [X] T013 Fix T008/T009 (review M2): after a publish or rollback the history is read again with as many revisions
  as were shown, in one page, so pages loaded with "Show more" and the focus on their "Roll back to this" stay
  (`useRevisionHistory.ts`, `PublishPage.tsx`).
- [X] T014 Fix T008 (review M3): when the last page removes the focused "Show more revisions", focus moves to the
  first revision it loaded (`RevisionHistory.tsx`).
- [X] T015 Fix T004 (review L1, L2): a rollback to a revision that is still running says so, and an invalid-file
  refusal says which revision number its failed attempt was recorded as (`rollbackOutcome.ts`).
- [X] T016 Fix T006/T008 (review L5, nits): the unstyled history list says `role="list"` for Safari; an app's change
  is a word ("Added", "Dropped", "Changed"); detail keys can't collide (`RevisionHistory.tsx`, `RevisionPreview.tsx`).
- [X] T017 Fix T003 (review L6): the mock refuses a rollback to a published revision without stored files with
  `ROLLBACK_TARGET_NOT_PUBLISHED`, as the API does (`mock/revisions.ts`).
- [X] T018 Fix tests of T006/T008/T009 (review T1, T2, axe gaps): the "nothing to publish" axe check waits for the
  described Publish button; the one-action-at-a-time test holds the rollback with a promise it resolves itself and
  double-activates the button; the history's editor buttons, enabled and disabled, pass jest-axe for both editor roles
  (`PublishHistory.spec.tsx`).
- [X] T019 Fix T006 (review L3): a "Refresh preview" button on the Preview card reads the preview again, so content
  changed while the page is open can be published without reloading the page (`PublishPage.tsx`).
- [X] T020 Record the review, its fixes and what was left in `test-plan.md`.
- [X] T021 After merging main (#16's `liveItemIds`): a mock rollback makes the target's versions live again, as the
  API's `VERSION_IS_LIVE` check reads the live revision's files; each published revision keeps its item ids in
  `RevisionsRecord.itemIds` (`src/shared/api/mock/{db,seed,revisions}.ts`, test in `mock/revisions.spec.ts`).
- [X] T022 Say in the contract copy and `test-plan.md` that PR #28 merged and the contract on express-api `origin/main`
  is unchanged; record the post-merge gate results.

## Dependencies

T001 → T002 → T003 → (T004, T005) → T006 → T007 → T008 → T009 → T010 → T011.
