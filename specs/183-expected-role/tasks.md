---
description: "Tasks for Git Issue 183 (web): every change of a user says which role the page showed"
---

# Tasks: Every change of a user says which role the page showed (Git Issue #183)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: MANDATORY, changed first and seen failing. One task = one commit; fast mode before each; in order.

## Phase 1: User Story 1 (P1)

**Independent test**: change a role and a reviewer's languages on Users.

- [X] T001 [US1] `expectedRole` is required in the client (FR-001, FR-002): `src/shared/api/types.ts`, `http/users.ts`,
  `mock/curation.ts`; tests `http/users.spec.ts`, `http/createHttpApi.spec.ts`, `mock/curation.spec.ts`.

## Phase 2: Living documents (fragments in `docs/specs/changes/`)

- [X] T002 DEVSPEC section 23; fragment `183-devspec.md`.
- [X] T003 TESTSPEC section 13; fragment `183-testspec.md`.

## Phase 3: Delivery

- [X] T004 `test-plan.md`, with the full run in Docker, and its TESTSPEC section 7 entry (`183-testspec-7.md`).

## Phase 4: Review of the branch

- [X] T005 L3: `test-plan.md` says what a Users page loaded before `2443c9e` was deployed gets from the new API.
- [X] T006 The full run once more, after `develop` is merged in: `test-plan.md`, `183-testspec-7.md`.

## Dependencies

T001 before T002 and T003; T004 after them; T005 and T006 last.
