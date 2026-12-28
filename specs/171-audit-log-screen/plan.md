# Implementation Plan: Audit log screen for admins (web)

**Branch**: `171-audit-log-screen-web` | **Spec**: [spec.md](spec.md) | **Issue**: curiouslearning/cl-cms-express-api#171

## Summary

One read-only admin page on `GET /api/audit-log`, built from the shared pieces the Library page uses: `FilterBar`,
`SectionCard` with `Table`, `ListDetailLayout`.

## Technical Context

React 19, TypeScript strict, MUI, React Router, Jest with Testing Library and `jest-axe`. No new dependency.

## Constitution Check

- I. Strict types: the client decodes every field; `kind` and `recordType` are read as text, so a value of a newer API
  does not break the page.
- II. Features: a new feature `src/features/audit-log` with its `index.ts`; it imports `@/shared` only.
- III. Tests first, each rule once at its lowest layer: the address and the days in `model/auditParams.spec.ts`, the words
  in `model/entryText.spec.ts`, the request in `http/auditLog.spec.ts`, the mock's filters in `mock/auditLog.spec.ts`,
  the page's behaviour in `AuditLogPage.spec.tsx`.
- IV. Gates: fast mode per commit.
- V. UI: MUI and theme tokens only; one icon, `HistoryOutlined`.
- VI. Accessibility: the page joins the axe sweep, the focus walk and the label check; the row's button carries
  `aria-current`; the outcome is text in a chip.
- VII. The page is its own lazy chunk, prefetched for admins like Users.
- VIII. Spec Kit straight through; the living documents last.
- IX. No dependency.

## Design

- `src/shared/api`: `AuditEntry`, `AuditLogQuery` (`types.ts`), `AuditLogApi.list(query)` (`CmsApi.ts`),
  `http/auditLog.ts`, `mock/auditLog.ts` with sample entries in `mock/seedAuditLog.ts`; the contract snapshot is refreshed
  from the API branch.
- `model/auditParams.ts`: `AuditView { person, record, from, to, page, entry }`, `parseView`, `writeView`,
  `queryOf(view)` (the first day's local start; the start of the day after the last day, as the API's `to` is
  exclusive), `daysProblem(view)`.
- `model/entryText.ts`: the words for kinds, kinds of record, outcomes and ways in.
- `components/AuditLogPage.tsx` holds the address and the request; `AuditFilterBar.tsx`, `AuditTable.tsx` and
  `AuditEntryDetail.tsx` show it. A day field keeps what is being typed and reports a whole date only, so typing a year
  does not send a request per digit.
- Shell: `NAV_ITEMS` (Advanced, admin), the route inside `RequireRole requires="admin"`, `lazyPages`, `sectionLoaders`,
  `PREFETCH_TARGETS`, the `SideNav` icon.
