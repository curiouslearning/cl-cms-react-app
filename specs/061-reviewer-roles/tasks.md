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
- [ ] T006 `docs/specs/PRD.md`: R-59; its fragment.
- [ ] T007 `docs/specs/DEVSPEC.md`: the reviewer's routes and API reads; its fragment.
- [ ] T008 `docs/specs/TESTSPEC.md` and its fragment, `test-plan.md`, `CHANGELOG.md`.
