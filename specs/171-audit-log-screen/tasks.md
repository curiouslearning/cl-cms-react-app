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
- [X] T008 TESTSPEC: the page's scenarios, with its fragment.
- [X] T009 `CHANGELOG.md` and `test-plan.md`.

## Phase 3: Review findings

- [X] T010 [US3] The panel lists every manifest an entry names (language, version, id) as its own fact. Test:
  `AuditLogPage.spec.tsx`.
- [X] T011 [US3] Below `lg` the entry a person opens is scrolled into view, mouse and touch included; an entry the address
  opens is not. Test: `AuditLogPage.spec.tsx`.
- [X] T012 [US2] An unknown kind of record, or a person's id longer than the API takes, is read as no filter; the mock
  answers 400 for an unknown kind as the API does; a failed load offers "Clear filters" when a filter is set. Tests:
  `auditParams.spec.ts`, `mock/auditLog.spec.ts`, `entryText.spec.ts`, `contractFixtures.spec.ts`,
  `AuditLogPage.spec.tsx`.
- [X] T013 [US2] The local-day rule is tested in a zone with a clock change, with literal instants:
  `auditParams.zone.spec.ts`, run in `America/New_York`.
- [X] T014 [US1] [US2] Focus goes to the filters when "First page", "Clear filters" or "Clear selection" goes away. Test:
  `AuditLogPage.spec.tsx`.
- [X] T015 [US3] "Close" in the panel, and Escape, close the entry and put focus back on its row's button. Test:
  `AuditLogPage.spec.tsx`.
- [X] T016 [US2] Leaving a day field with an unfinished day shows the day in use again. Test: `AuditLogPage.spec.tsx`.
- [X] T017 [US2] A day after the year 2100 is not a day, so the address can't ask for an impossible time. Test:
  `auditParams.spec.ts`.
- [X] T018 [US1] While the next page loads, the page number shown is that of the entries shown. Test:
  `AuditLogPage.spec.tsx`.
- [X] T019 PRD and `CHANGELOG.md`: a shared link to an entry can stop finding it as new entries arrive; no route reads one
  entry.
- [X] T020 UISPEC: S38 (T010 to T018).
- [X] T021 DEVSPEC: 23.1 (T011 to T018).
- [X] T022 TESTSPEC: section 8's count, sections 13, 14 and 31.3.
- [X] T023 `spec.md` and `test-plan.md`: the review's behaviour and the results of the full verify run.

## Phase 4: The browser check

- [X] T024 [US1] The table keeps its columns readable and scrolls sideways in its labelled region when they don't fit: an
  email and an operation wrap between their words, the time stays on one line, and what was done has room. Test:
  `AuditLogPage.spec.tsx`.

## Phase 5: Second review

- [X] T025 [US3] An entry that Back or Forward opens again moves neither focus nor the page: a pick counts once. Tests:
  `AuditLogPage.spec.tsx`.
- [X] T026 [US3] While the page of the entry in the address loads, the panel says it is loading, not that the entry is
  missing. Test: `AuditLogPage.spec.tsx`.
- [X] T027 [US3] Picking the open entry again adds no step to the browser's history. Test: `AuditLogPage.spec.tsx`.
- [X] T028 The assertion on an email cell's `overflow-wrap`, which passed before T024 too, is removed.
- [X] T029 UISPEC: S38 (T025 to T027, and the known limit of an email read in pieces), with its fragment.
- [ ] T030 DEVSPEC: 23.1 (T025, T026), with its fragment.
- [ ] T031 TESTSPEC: section 31.3 (T025 to T027), with its fragment.
