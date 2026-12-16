# Implementation Plan: Users page, active and deactivated users

**Branch**: `117-users-status` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

## Summary

The Users page (S29) lists every user, active and deactivated, with a status chip in words ("Active", "Deactivated")
and, for a deactivated user, the time of deactivation. A deactivated row shows its role as text and a "Reactivate"
button, which re-adds the email with the row's role and note (`POST /api/users`, which the API answers by bringing
back the same account). The client reads `GET /api/users?status=all` (the API half of #117) and decodes the two new
fields, reading their absence as an active user. The mock keeps deactivated users with their time. No new library.

## Technical Context

**Language/Version**: TypeScript (strict), React 19, MUI 9
**Data**: `CmsApi.users` (HTTP and mock); the contract snapshot refreshed from the API branch `117-users-status`
**Testing**: Jest + React Testing Library + `jest-axe`: `http/users.spec.ts`, `http/dto.spec.ts`,
`mock/curation.spec.ts`, `src/test/contractFixtures.spec.ts`, `features/users/components/UsersPage.spec.tsx`
**Constraints**: theme tokens only (`styling.spec.ts`); status never by colour alone; start-up bundle unchanged (the
page is already lazy)
**Scale**: tens of users

## Constitution Check

| Principle | How the plan meets it |
|---|---|
| I Strict types | `UserStatus = 'active' \| 'deactivated'`; the row's actions switch on it exhaustively |
| II Feature architecture | Changes stay in `src/features/users` and `src/shared/api`; no other feature imported |
| III Colocated specs, test first | Each task's `it(...)` cases written first and seen failing |
| IV Green build | Fast mode per commit (typecheck, lint, touched specs); one `CI=true npm run verify` at the end |
| V Component-driven UI | `StatusChip` (tones `green`, `grey`), `LocalTime`, `Button`, the shared `Table` |
| VI Accessibility | Status in words; distinct button names ("Reactivate <email>"); `aria-disabled` while busy; focus to the list heading after each change; jest-axe with deactivated rows |
| VII Simplicity & performance | No new endpoint client method: Reactivate calls the existing `users.add` |
| VIII Spec-driven | This folder; one commit per task |
| IX Dependencies | None added |

## Project Structure

```
src/shared/api/types.ts            # UserStatus; AllowedUser gains status, deactivatedAt
src/shared/api/http/dto.ts         # allowedUser: status and deactivatedAt, absent → active and null
src/shared/api/http/users.ts       # list(): GET /api/users?status=all
src/shared/api/mock/{db,seed,curation}.ts  # deactivated users kept with status and time; one seeded
src/test/contractFixtures.ts       # userJson with status and deactivatedAt
src/test/contract/openapi-schemas.json     # refreshed (User gains status, deactivatedAt; still v0.4.0)
src/features/users/components/UsersPage.tsx  # status column, Reactivate, "All users", the note
```

## Complexity Tracking

None.
