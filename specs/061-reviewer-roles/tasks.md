---
description: "Tasks for Git Issue 61 (web): reviewer roles and login"
---

# Tasks: Reviewer roles and login, web (Git Issue #61)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: MANDATORY. Each task's cases are written first and seen failing. One task = one commit with its code, its
tests and its `[X]` here.

## Phase 1: Build

- [X] T001 [US1] The roles, the review reads and review languages in the types, both clients and the contract snapshot
  (FR-001, FR-002, FR-003). Tests: `permissions.spec.ts`, `http/review.spec.ts`, `http/users.spec.ts`, `http/dto.spec.ts`,
  `createHttpApi.spec.ts`, `mock/review.spec.ts`, `mock/curation.spec.ts`, `contractFixtures.spec.ts`.
- [X] T002 [US2] The review page (FR-002). Tests: `ReviewPage.spec.tsx`.
- [X] T003 [US3] `/review` for reviewers, everything else for staff, and the reviewer's layout (FR-004, FR-006). Tests:
  `src/app/reviewer.spec.tsx`.
- [X] T004 [US4] An admin lets a reviewer in, with their languages (FR-005). Tests: `UsersPage.reviewers.spec.tsx`.

## Phase 2: Documents

- [X] T005 `docs/specs/UISPEC.md`: S39 (review page), S29, S1, 3, 7.1 and 9; its fragment.
- [X] T006 `docs/specs/PRD.md`: R-59; its fragment.
- [X] T007 `docs/specs/DEVSPEC.md`: the reviewer's routes and API reads; its fragment.
- [X] T008 `docs/specs/TESTSPEC.md` and its fragment, `test-plan.md`, `CHANGELOG.md`.

## Phase 3: Findings of the code and security reviews (28 Dec 2026)

- [X] T009 M1 Saving a reviewer's languages leaves out a language deleted since the page loaded. Test:
  `UsersPage.reviewers.spec.tsx`.
- [X] T010 S-H1 The reviewer levels show only where the server lets the admin add reviewers (`/api/me`
  `permissions.canAddReviewers`); its refusal is shown. Tests: `dto.spec.ts`, `sessionInfo.spec.ts`, `curation.spec.ts`,
  `UsersPage.reviewers.spec.tsx`.
- [X] T011 Low 1 A page past the end goes back to the last one. Test: `ReviewPage.spec.tsx`.
- [X] T012 Low 2 An asset's text and a game's name are their row's header. Test: `ReviewPage.spec.tsx`.
- [X] T013 Low 3 Players of one letter with the same label are numbered. Test: `ReviewPage.spec.tsx`.
- [X] T014 Low 4 The page's range is announced politely. Test: `ReviewPage.spec.tsx`.
- [X] T015 Low 5 `CmsApi.ts` keeps its import order; only the review types are added.
- [X] T016 Low 6 The mock orders review assets by the API's collation and changes roles as the API does. Tests: mock
  `review.spec.ts`, `curation.spec.ts`.
- [X] T017 Low 8, S-L7 Making staff a reviewer, or a reviewer staff, asks first. Test: `UsersPage.reviewers.spec.tsx`.
- [X] T018 M3 A game reviewer's list says published games, and the mock follows. Tests: mock `review.spec.ts`,
  `ReviewPage.spec.tsx`.
- [X] T019 The contract snapshot, from the API branch after its review fixes. Test: `contractFixtures.spec.ts`.
- [X] T020 UISPEC: S29 and S39.
- [X] T021 PRD: R-59.
- [X] T022 DEVSPEC: the session's permission, the Users page, the review page and the mock.
- [X] T023 TESTSPEC, `test-plan.md`, `spec.md` and `CHANGELOG.md`.

## Phase 4: Findings of the second security review (28 Dec 2026)

- [X] T024 M1 The mock's games for a game reviewer are those of the live revision, not of today's manifest. Test: mock
  `review.spec.ts`.
- [X] T025 L4 A change of role or languages sends the role the page showed; the list loads again when it fails. Tests:
  `UsersPage.reviewers.spec.tsx`, `http/users.spec.ts`, mock `curation.spec.ts`.
- [X] T026 L5 The mock lets some of a reviewer's languages be taken away while reviewers are switched off. Test: mock
  `curation.spec.ts`.
- [X] T027 The contract snapshot, from the API branch after these fixes. Test: `contractFixtures.spec.ts`.
- [X] T028 UISPEC S29 and S39, PRD R-59, DEVSPEC, TESTSPEC, `test-plan.md` and `spec.md`.

## Phase 5: Findings of the browser check (28 Dec 2026)

- [X] T029 The Users table's Role column has a least width, so the chosen role and a reviewer's languages can be read;
  the table keeps scrolling sideways in its card. Test: `UsersPage.reviewers.spec.tsx`; UISPEC S29, TESTSPEC.

## Phase 6: Findings of the third review (28 Dec 2026)

- [X] T030 L-1 "Change languages" sends the languages it opened with, so one another admin just took away is not given
  back; the list loads again. Tests: `UsersPage.reviewers.spec.tsx`, `http/users.spec.ts`, mock `curation.spec.ts`.
- [ ] T031 The contract snapshot, from the API branch after these fixes. Test: `contractFixtures.spec.ts`.
- [ ] T032 UISPEC S29, DEVSPEC, TESTSPEC, `test-plan.md` and `spec.md`.
