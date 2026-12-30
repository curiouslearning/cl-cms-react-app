# Tasks: Play a game with the library as it is now

**Input**: [spec.md](spec.md), [plan.md](plan.md). Tests first, seen failing. One task = one commit, fast mode, in order.

## Phase 1: User Story 1 (P1)

- [X] T001 [US1] The client (FR-001): the contract snapshot, `types.ts`, `CmsApi.ts`, `http/content.ts`, `http/dto.ts` and
  the mock; tests beside them.
- [X] T002 [US1] `DraftPreviewDialog` (US1.2 to US1.4, FR-002, FR-003) with its spec.
- [X] T003 [US1] "Play draft" on the Apps tab (US1.1, US1.5) with its cases.

## Phase 2: Living documents (fragments in `docs/specs/changes/`)

- [X] T004 PRD R-20; fragment `57-prd.md`.
- [X] T005 DEVSPEC sections 4, 11, 12.4 and 18; fragment `57-devspec.md`; `CHANGELOG.md`.
- [X] T006 UISPEC S9, S21 and the action table; fragment `57-uispec.md`.
- [X] T007 TESTSPEC; fragment `57-testspec.md`.

## Phase 3: Delivery

- [X] T008 `test-plan.md`.

Fixes after the security review of 31 December 2026:

- [X] T009 [US1] The draft note says that recordings and assets not yet reviewed play too; its case and UISPEC S21.
- [X] T010 `develop` merged (Git Issue #62, slice 2) and the contract snapshot regenerated from the API branch.
