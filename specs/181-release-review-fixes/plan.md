# Implementation Plan: Four small fixes from the 29 Dec release review

**Branch**: `181-release-review-fixes` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/181-release-review-fixes/spec.md`

## Summary

Local fixes in three existing features (`audit-log`, `users`, `languages`) and one in the mock's token creation. No new
file under `src/`, no API change.

## Technical Context

**Language/Version**: TypeScript strict, React 19

**Primary Dependencies**: MUI, React Router (as they are); no new dependency

**Storage**: N/A

**Testing**: Jest, React Testing Library, `user-event`, `jest-axe`

**Target Platform**: desktop browsers

**Project Type**: single web app

**Performance Goals**: start-up JS stays within 150 kB gzip (the pages touched are lazy)

**Constraints**: WCAG 2.2 AA; an unavailable control keeps focus (`aria-disabled`, not `disabled`)

**Scale/Scope**: five source files

## Constitution Check

*GATE: passes before and after design.*

- I. Strict types: no cast, no `any`.
- II. Features: each change stays inside its feature; `users` uses the shared toast.
- III. Tests first, in the specs beside the pages; each case seen failing. FR-006 at the mock's own spec.
- IV. Fast mode per commit; one full run at the end, asked for by the session that started the work.
- V, VI. Theme values only; `aria-disabled` keeps the row's button in the tab order and announces it; axe on the inert
  rows.
- VII. No new state library, hook or component.
- VIII. Spec Kit straight through; living documents last, by fragment.
- IX. No dependency.

## Design

- **Audit log (FR-001)**: `AuditLogPage` passes `loading={list.status === 'loading'}` to `AuditTable`. While it is set a
  row has no `onActivate` (so no hand pointer) and its button is `aria-disabled` and does nothing; the table's body is
  dimmed and its rows have no hover colour.
- **Languages dialog (FR-002)**: `UsersPage.saveLanguages`, on 404 or 409, reads the users again, puts them in the table
  and gives the open dialog the reviewer as they are now, then throws the reason. The dialog sets its ticks from the
  user whenever it is given another one, and asks for the languages again, so a deleted one is no longer offered. With
  no active reviewer to go on with, or a failed read, the page shows the API's reason as a toast and returns, and the
  dialog closes as after a save.
- **Cancelled save (FR-003)**: `ReviewLanguagesDialog` knows whether it is still open (a ref its effect sets and
  clears). After a save it calls `onClose` only then; a failure otherwise goes to a toast that names the person.
  `UsersPage` keeps a copy of the user per opening, so a late answer never changes a dialog opened after it.
- **Delete question (FR-004)**: the first sentence goes; the tooltip becomes "Delete this language".
- **Sample data (FR-005, FR-006)**: the page's test deletes a real language; `mockTokens.create` reads the clock once.

## Project Structure

```text
src/features/audit-log/components/{AuditLogPage,AuditTable}.tsx, AuditLogPage.spec.tsx
src/features/users/components/{UsersPage,ReviewLanguagesDialog}.tsx, UsersPage.reviewers.spec.tsx
src/features/languages/components/{LanguagesPage,LanguageRowActions}.tsx, LanguagesPage.spec.tsx
src/shared/api/mock/curation.ts, curation.spec.ts
```

**Structure Decision**: no new folder or file; no `data-model.md`, `contracts/` or `quickstart.md`, as no data, interface
or set-up changes, and no `research.md`, as nothing was unknown (the choices are in the spec's Clarifications).

## Complexity Tracking

No violation.
