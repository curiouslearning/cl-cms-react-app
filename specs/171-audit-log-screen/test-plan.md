# Test Plan: Audit log screen for admins

**Feature**: `specs/171-audit-log-screen/` | **Branch**: `171-audit-log-screen-web` | **Date**: 2026-12-28
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Draft (automated part run; the checks by hand in section 5 are open)

## 1. Scope

### In scope

- Reading the log, narrowing it, opening an entry, for admins; its client, mock and contract fixtures.

### Out of scope

- What is recorded and how the API filters: the API's own scenarios (its TESTSPEC section 47).
- Retention, export and a record's history on its page: not built.

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (components) | Jest + React Testing Library + user-event | `src/features/audit-log/components/AuditLogPage.spec.tsx` |
| Domain logic | Jest | `src/features/audit-log/model/*.spec.ts` |
| Client and mock | Jest | `src/shared/api/http/auditLog.spec.ts`, `src/shared/api/mock/auditLog.spec.ts`, `src/test/contractFixtures.spec.ts` |
| Whole app | Jest, `jest-axe` | `src/app/a11y.spec.tsx`, `focus.spec.tsx`, `navLabels.spec.tsx` |
| Manual | Browser and assistive technology (section 5) | n/a |

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file and test | Status |
| --- | --- | --- | --- |
| US1 | AC1 newest first, what, kind, who, when, outcome | `AuditLogPage.spec.tsx` "lists the entries newest first…" | Pass |
| US1 | AC2 paging, in the address | `AuditLogPage.spec.tsx` "shows 50 a page…" | Pass |
| US1 | AC3 admins only | `AuditLogPage.spec.tsx` "is not for a %s…", `permissions.spec.ts` | Pass |
| US1 | AC4 a failed load | `AuditLogPage.spec.tsx` "says why the log could not load…" | Pass |
| US2 | AC1, AC2 person, kind of record | `AuditLogPage.spec.tsx` "narrows to one person…", `http/auditLog.spec.ts` | Pass |
| US2 | AC3 whole local days | `auditParams.spec.ts` "asks for whole local days…", `AuditLogPage.spec.tsx` "narrows to days…", `auditParams.zone.spec.ts` (clock changes) | Pass |
| US2 | AC4 days reversed | `AuditLogPage.spec.tsx` "says so when the first day is after the last…" | Pass |
| US2 | AC5 nothing matches | `AuditLogPage.spec.tsx` "says when nothing matches…" | Pass |
| US2 | AC6 a shared address | `auditParams.spec.ts` "writes only what is not the default, and reads it back" | Pass |
| US3 | AC1 a change | `AuditLogPage.spec.tsx` "shows a change whole…", "shows the token…" | Pass |
| US3 | AC2 a Publish or rollback | `AuditLogPage.spec.tsx` "shows the revision, the languages and every manifest…" | Pass |
| US3 | AC3 the reason | `AuditLogPage.spec.tsx` "shows why an entry failed…" | Pass |
| US3 | AC4 the keyboard | `AuditLogPage.spec.tsx` "moves focus to the panel…" | Pass |
| US3 | AC5 narrow screens | `AuditLogPage.spec.tsx` "brings an entry a person opens into view…" | Pass |
| US3 | AC6 closing | `AuditLogPage.spec.tsx` "closes with Close or Escape…" | Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| A kind the web app does not know | `entryText.spec.ts`, `http/auditLog.spec.ts` | Pass |
| A page past the last, an entry not on the page | `AuditLogPage.spec.tsx` | Pass |
| A filter the API would refuse in the address | `auditParams.spec.ts`, `mock/auditLog.spec.ts`, `AuditLogPage.spec.tsx` | Pass |
| A year half typed, a day left unfinished, a day that does not exist | `auditParams.spec.ts`, `AuditLogPage.spec.tsx` | Pass |
| A person no longer listed; the people can't load | `AuditLogPage.spec.tsx` | Pass |

## 5. Manual & Exploratory Checklist

- [ ] Keyboard only, with the native day pickers of Chrome, Safari, Firefox and Edge; a day left with a part missing resets
- [ ] Screen reader: the table, the panel's heading, the status text
- [ ] Contrast and the day picker's icon in the light and dark themes
- [ ] 360px, 768px and 1280px widths
- [ ] Against a real API: a change, a Publish and a token's change show up

## 6. Results

Fast mode: lint, typecheck and the touched folders' tests per commit (counts in each commit's `Gates` line). The full
`npm run verify` (lint, typecheck, every test with coverage, build, size) passed after the review's fixes and the merge of
`develop`; its counts are in the body of the commit of T023. Not seen in a browser yet (section 5).

## 7. Known Gaps & Risks

- The API must be released first: an older one ignores the new filters and does not send `recordType`, which the page
  refuses as a malformed answer.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
| Reviewer | | | |
