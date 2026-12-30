# Test Plan: Every change of a user says which role the page showed

**Feature**: `specs/183-expected-role/` | **Branch**: `183-expected-role` | **Date**: 2026-12-30
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

## 1. Scope

### In scope

- US1: the client requires and sends the role the page showed; the sample-data server compares it.

### Out of scope

- What the Users page shows, which does not change. The API's 400 and 409, which are the API repository's tests.

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| Requests, sample data | Jest | `src/shared/api/http/users.spec.ts`, `src/shared/api/mock/curation.spec.ts` |
| Behaviour (page) | Jest, React Testing Library, user-event | `src/features/users/components/UsersPage*.spec.tsx` |
| A change without the role | `tsc -b` | `src/shared/api/types.ts` |

**Environments**: Node 22 in Docker (`node:22-bookworm-slim`), jsdom.

## 3. Traceability Matrix

Every test passes.

| Story | Acceptance criterion | Spec file → test name |
| ----- | -------------------- | --------------------- |
| US1.1, US1.2 | The request names the role, and for languages the languages too | `http/users.spec.ts` → "changes only what the patch names, always with the role the page showed (Git Issue 183), with PATCH /api/users/{email}"; the page's own changes: `UsersPage.spec.tsx` → "changes a role", `UsersPage.reviewers.spec.tsx` → "changes a reviewer's languages in a dialog" (the sample data refuses another role) |
| US1.3 | A row that is out of date | `UsersPage.reviewers.spec.tsx` → "sends the role the page showed, and shows the real one when another admin changed it meanwhile"; `curation.spec.ts` → "refuses a change made on a page that showed another role (Git Issue 61)" |

## 4. Edge Cases & Negative Tests

| Case | Covered by |
| ---- | ---------- |
| A change written without the role | The type: before the tests sent it, `npm run typecheck` refused them |

## 5. Manual & Exploratory Checklist

- [ ] Not run: the page in a browser, and against the real API. Nothing on the page changed.

## 6. Results

### Full run

The gate container (`node:22-bookworm-slim` with `git`), `CI=true npm run verify` on the branch at `000db12`, after the review and with `develop` merged in:

| Gate | Result |
| ---- | ------ |
| lint | 0 errors |
| typecheck | 0 errors |
| test | 289 suites, 6756 tests passed |
| build, size | initial JS 139.12 kB gzip (budget 150 kB) |

### Coverage

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| All files | 94.69% | 87.81% | 96.98% | 96.35% |

## 7. Known Gaps & Risks

- The web release of 23 December (`9d0b3b1`) and older do not send the role: rolled back that far with the new API, a
  change of a role answers 400 and changes nothing.
- A Users page that was open before `2443c9e` was deployed still runs the older code and sends only the new role: with the
  new API it gets the same 400, and nothing changes, until the page is loaded again.

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | | | |
| Reviewer | | | |
