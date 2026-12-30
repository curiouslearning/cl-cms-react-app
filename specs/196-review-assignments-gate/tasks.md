# Tasks: Review assignments are shown only where the review flow is on

**Input**: [spec.md](spec.md). Tests first, seen failing. One task = one commit, fast mode, in order.

## Phase 1: User Story 1 (P1)

- [X] T001 [US1] The permission (FR-001, FR-003): the contract snapshot, `types.ts`, `http/dto.ts`, `sessionInfo.ts`, the
  mock's session and its review assignments; tests beside them.
- [X] T002 [US1] The menu, the pages, the breadcrumb and the download hint (FR-002): `permissions.ts`, `routes.tsx`,
  `RequireReviewAssignments.tsx`, `breadcrumbs.ts`, `prefetch.ts`; tests beside them and `reviewAssignments.off.spec.tsx`.

## Phase 2: Living documents (fragments in `docs/specs/changes/`)

- [ ] T003 PRD R-65; fragment `62-prd.md`.
- [ ] T004 DEVSPEC sections 3, 9, 10, 13.3 and the mock's; fragment `62-devspec.md`; `CHANGELOG.md`.
- [ ] T005 UISPEC the menu, S42 and S43; fragment `62-uispec.md`.
- [ ] T006 TESTSPEC; fragment `62-testspec.md`.

## Phase 3: Delivery

- [ ] T007 `test-plan.md`.
