---
description: "Tasks for Git Issue 171 (web): audit log screen for admins"
---

# Tasks: Audit log screen for admins (Git Issue #171, web)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: MANDATORY, written first and seen failing.

## Commits

One task = one commit with its code, its tests and its `[X]`: `<type>(171-audit-log-screen): <TaskID> <summary>`, body
`Spec: specs/171-audit-log-screen/tasks.md#<TaskID>` and `Gates (fast mode): …`. Source comments say "Git Issue 171".

## Phase 1: The page

- [X] T001 [US1] [US2] The client: types, `AuditLogApi`, HTTP and mock, sample entries, fixtures and the refreshed
  contract snapshot. Tests: `http/auditLog.spec.ts`, `createHttpApi.spec.ts`, `contractFixtures.spec.ts`,
  `mock/auditLog.spec.ts`.
- [X] T002 [US1] The page with its list and paging, its route, menu item, icon, chunk and prefetch. Tests:
  `AuditLogPage.spec.tsx`, `entryText.spec.ts`, `auditParams.spec.ts`, `permissions.spec.ts`, `SideNav.spec.tsx`,
  `navLabels.spec.tsx`, `focus.spec.tsx`, `a11y.spec.tsx`.
- [X] T003 [US2] The filters: person, kind of record, first and last day. Tests: `auditParams.spec.ts`,
  `AuditLogPage.spec.tsx`.
- [X] T004 [US3] The panel: what an entry holds. Tests: `entryText.spec.ts`, `AuditLogPage.spec.tsx`, `a11y.spec.tsx`.

## Phase 2: The documents

- [X] T005 PRD: the web row of R-54, with its fragment.
- [X] T006 UISPEC: S38 Audit log, the menu, the visibility matrix, with its fragment.
- [X] T007 DEVSPEC: the route, the client, the feature, with its fragment.
- [ ] T008 TESTSPEC: the page's scenarios, with its fragment.
- [ ] T009 `CHANGELOG.md` and `test-plan.md`.
