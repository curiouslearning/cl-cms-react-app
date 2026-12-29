---
description: "Tasks for Git Issue 178 (web): the audit log's panel shows what a change to a person's access was"
---

# Tasks: The audit log's panel shows what a change to a person's access was (Git Issue #178)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: MANDATORY. Each task's `it(...)` cases are written first and seen failing before the task's code.

One task = one commit with its code, its tests and its `[X]`; fast mode before each. T001 comes first, as the type is
needed by the others; the stories then go in the order the panel's tests need.

## Phase 1: User Story 2 - The page works with an older or a newer API (P2)

**Independent test**: read a page without the field, and one with a role this version does not know.

- [X] T001 [US2] The client reads `change.access` (FR-005): `src/shared/api/types.ts`, `src/shared/api/http/auditLog.ts`,
  the sample entries in `src/shared/api/mock/seedAuditLog.ts`, the snapshot `src/test/contract/openapi-schemas.json`
  refreshed from the API's `origin/develop`, and the fixture in `src/test/contractFixtures.ts`. Tests in
  `http/auditLog.spec.ts`: an entry with access whole, one side null, a missing field, an unknown role.

## Phase 2: User Story 3 - The sample data behaves like the API (P3)

**Independent test**: add, change and remove a person on the sample data, then read the log.

- [X] T002 [US3] The mock's changes of users add entries (FR-006) in `src/shared/api/mock/curation.ts`. Tests in
  `src/shared/api/mock/auditLog.spec.ts`: added, role, languages, neither, removed, added back; a refused change adds none.

## Phase 3: User Story 1 - See what access a change gave or took (P1)

**Independent test**: open the entry of a reviewer who was given a language.

- [X] T003 [US1] The panel shows the access in words and its closing sentence is true (FR-001 to FR-004):
  `src/features/audit-log/model/entryText.ts`, `src/features/audit-log/components/AuditEntryDetail.tsx`. Tests in
  `entryText.spec.ts` (each kind of change, one side in words) and `AuditLogPage.spec.tsx` (the panel's facts and sentence,
  a language gone from the CMS, names that can't load, axe).

## Phase 4: Living documents and delivery

- [X] T004 `docs/specs/UISPEC.md` (S38) and its fragment `docs/specs/changes/178-uispec.md`
- [X] T005 `docs/specs/DEVSPEC.md` (8.1, 23.1) and its fragment `docs/specs/changes/178-devspec.md`
- [X] T006 `docs/specs/PRD.md` (R-54) and its fragment `docs/specs/changes/178-prd.md`
- [X] T007 `docs/specs/TESTSPEC.md` (13, 14, 31.3: counts and what the cases check) and its fragment
  `docs/specs/changes/178-testspec.md`
- [X] T008 `CHANGELOG.md` under Unreleased
- [X] T009 `specs/178-audit-access-panel/test-plan.md` with the full run's results, and the TESTSPEC section 7 fragment
  `docs/specs/changes/178-testspec-7.md`

## Phase 5: Review findings

- [X] T010 Fix T001 (review 1): an `access` of the wrong shape is read as null instead of failing the page of the log.
  `src/shared/api/http/auditLog.ts`; each shape in `http/auditLog.spec.ts`; `spec.md` FR-005, DEVSPEC 23.1, TESTSPEC 13.
- [X] T011 Fix T002 and T003 (review 2): languages compare as sets, a code given twice counting once, as in the API.
  `src/features/audit-log/model/entryText.ts`, `src/shared/api/mock/curation.ts`; `entryText.spec.ts`, `mock/auditLog.spec.ts`.
- [X] T012 Fix T003 (review 3): the case of names that can't load asserts after the failure has arrived, not while they load.
  `AuditLogPage.spec.tsx`.
- [X] T013 The full run after the review in `test-plan.md` and `docs/specs/changes/178-testspec-7.md`.
