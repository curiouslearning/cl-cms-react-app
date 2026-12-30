# Implementation Plan: The audit log's panel shows what a change to a person's access was

**Branch**: `178-audit-access-panel` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/178-audit-access-panel/spec.md`

## Summary

The client reads `change.access` (API #178), the mock's changes of users add entries that hold it, and the entry panel
shows it in words. No new file under `src/`, no new route, no new dependency.

## Technical Context

**Language/Version**: TypeScript strict, React 19

**Primary Dependencies**: MUI, React Router (as they are); no new dependency

**Storage**: N/A

**Testing**: Jest, React Testing Library, `user-event`, `jest-axe`

**Target Platform**: desktop browsers

**Project Type**: single web app

**Performance Goals**: start-up JS stays within 150 kB gzip (the page is lazy)

**Constraints**: WCAG 2.2 AA; works with an API that does not send the field

**Scale/Scope**: six source files and the contract snapshot

## Constitution Check

*GATE: passes before and after design.*

- I. Strict types: `AccessChange` and `UserAccess` in `shared/api/types.ts`; no cast, no `any`.
- II. Features: `src/features/audit-log`; role names through `features/auth`'s `index.ts`, as the Users page takes them,
  in the component only, so the model stays free of React.
- III. Tests first: the comparison in `model/entryText.spec.ts`, the decoder and the mock in their own specs, the page
  spec for what the panel composes.
- IV. Fast mode per commit; one full run in the gate container at the end, asked for by the session that started the work.
- V, VI. The panel's existing facts (a `dl`), theme values only; axe on an open entry with access.
- VII. No state library or hook added; the languages are read only when an entry that holds some is opened.
- VIII. Spec Kit straight through; living documents last, by fragment.
- IX. No dependency.

## Design

- **Client (FR-002, FR-005)**: `AuditChange.access: AccessChange | null`, `AccessChange = { before, after }`, each
  `UserAccess | null`, `UserAccess = { role: string, reviewLanguages }`. The decoder reads a missing field as null. `role`
  is text, as an entry's `kind` is: `knownOr`'s fallback would name a role the person never had. The snapshot of the
  contract is refreshed from the API's `origin/develop`, and the fixture gains an entry with access.
- **Mock (FR-006)**: `mockUsers` puts an entry at the front of `auditEntries` after each stored add, change and remove:
  the operation and the path as the contract writes them (`/api/users/{email}`), the person's id, 201, 200 or 204, and the
  access. At the front, so of two entries of one moment the newer shows first, as the API orders them.
- **Panel (FR-001 to FR-004)**: `accessText` (what changed) and `sideText` (one side in words) in `model/entryText.ts`;
  `AccessFacts` in `AuditEntryDetail.tsx` shows "Access", "Access before" and "Access after" and reads `languages.list()`
  for the names when the entry holds a language. The closing sentence has two forms.

## Project Structure

```text
src/shared/api/types.ts, http/auditLog.ts, http/auditLog.spec.ts
src/shared/api/mock/curation.ts, auditLog.ts, auditLog.spec.ts, seedAuditLog.ts
src/features/audit-log/model/entryText.ts, entryText.spec.ts
src/features/audit-log/components/AuditEntryDetail.tsx, AuditLogPage.spec.tsx
src/test/contract/openapi-schemas.json, src/test/contractFixtures.ts
```

**Structure Decision**: no new folder or file; no `data-model.md` or `contracts/` (the API's contract is the source), and
no `research.md`, as nothing was unknown (the choices are in the spec's Clarifications).

## Complexity Tracking

No violation.
