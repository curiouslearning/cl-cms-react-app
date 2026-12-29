# Test Plan: The audit log's panel shows what a change to a person's access was

**Feature**: `specs/178-audit-access-panel/` | **Branch**: `178-audit-access-panel` | **Date**: 2026-12-30
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

## 1. Scope

### In scope

- US1: the panel's words. US2: older and newer APIs. US3: the sample data's entries.

### Out of scope

- The API's part, already on its `develop`; a person's history (not built, PRD R-54).

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| Words and comparison | Jest | `src/features/audit-log/model/entryText.spec.ts` |
| Page | Jest, React Testing Library, user-event, jest-axe | `src/features/audit-log/components/AuditLogPage.spec.tsx` |
| Client and sample data | Jest | `src/shared/api/http/auditLog.spec.ts`, `src/shared/api/mock/auditLog.spec.ts` |
| Contract | Ajv against the snapshot | `src/test/contractFixtures.spec.ts` |
| Static analysis, build, size | `tsc -b`, oxlint, Vite | `npm run verify` |

**Environments**: Node 22 in Docker (`node:22-bookworm-slim`), jsdom.

## 3. Traceability Matrix

`E` is `entryText.spec.ts`, `P` is `AuditLogPage.spec.tsx`; every test passes.

| Story | Acceptance criterion | Spec file → test name |
| ----- | -------------------- | --------------------- |
| US1.1, US1.2, US1.3 | Which change it was, and both sides | E → "says what a change did to a person's access: %s (Git Issue 178)" (8 rows); "says the access a person had or has, the languages in one order, and that a reviewer has none (Git Issue 178)" |
| US1.4 | Languages by name and code, or by code | P → "shows it in words, a language gone from the CMS by its code, and says that only these values are kept"; "shows the languages by their codes when their names cannot be loaded" |
| US1.5 | The closing sentence | P → the first of US1.4 (kept); "shows a change whole: how, the operation, the address, the records and the status, and that values are not kept" (not kept) |
| US2.1 | An API without the field | `http/auditLog.spec.ts` → "reads a change of a person's access: a side that is null, a role it does not know, and none from an API that does not send it (Git Issue 178)" |
| US2.2 | An unknown role | the same; P → "shows a role it does not know by the API's name, and asks for no languages when the entry holds none" |
| US3.1, US3.2, US3.3 | The sample data's entries | `mock/auditLog.spec.ts` → "adds an entry for each change of a person, by the API's rules for their access; a refused one adds none (Git Issue 178)" |

## 4. Edge Cases & Negative Tests

| Case | Covered by |
| ---- | ---------- |
| An access of the wrong shape (review 1) | `http/auditLog.spec.ts` → "reads an access of the wrong shape as none, and still shows the page: %s (Git Issue 178)" (10 rows) |
| The same languages in another order, or one given twice (review 2) | E, rows "No change"; `mock/auditLog.spec.ts` |
| A reviewer with no language; staff | E, "says the access a person had or has, …" |
| A language's delete, or an entry from before the API's part | They hold no access: P → "shows a change whole: …" |

## 5. Manual & Exploratory Checklist

- [ ] Not run: a browser (none may be used on the machine of this run), a screen reader, the real API.
- [ ] To try on sample data: change a person on Users, open the entry in the Audit log.

## 6. Results

### Full run

The gate container (`node:22-bookworm-slim` with `git`), `CI=true npm run verify` on the branch at `c7a7cfa`, after the review's fixes:

| Gate | Result |
| ---- | ------ |
| lint | 0 errors |
| typecheck | 0 errors |
| test | 288 suites, 6699 tests passed |
| build, size | initial JS 139.04 kB gzip (budget 150 kB) |

### Coverage

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| All files | 94.62% | 87.66% | 96.93% | 96.31% |

## 7. Known Gaps & Risks

- The panel names the person changed by their user id only, as the API records them.
- The API's rules for the access are written a second time in the mock; a change there must be followed here.

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | | | |
| Reviewer | | | |
