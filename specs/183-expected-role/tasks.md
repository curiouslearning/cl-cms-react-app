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

- [ ] T002 DEVSPEC section 23; fragment `183-devspec.md`.
- [ ] T003 TESTSPEC section 13; fragment `183-testspec.md`.

## Phase 3: Delivery

- [ ] T004 `test-plan.md`, with the full run in Docker, and its TESTSPEC section 7 entry (`183-testspec-7.md`).

## Dependencies

T001 before T002 and T003; T004 last.
