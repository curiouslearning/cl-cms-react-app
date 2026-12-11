# Implementation Plan: Users page, user ids and deactivation

**Branch**: `issue-47` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/047-user-deactivation/spec.md` (Git Issue #47, R-03)

## Summary

The client type `AllowedUser` gains `id` and `createdAt` (contract v0.4.0, `User`), decoded in `http/dto.ts`. The mock
(`src/shared/api/mock/curation.ts`, `mockUsers`) follows the API's spec 037: it keeps deactivated users aside in
`db.removedUsers`, so the allowlist (`db.users`, which sign-in reads) holds active users only; a re-add brings the old
record and id back; an active email answers 409; unknown or deactivated emails answer 404; an admin cannot deactivate
themselves (400). The Users page says "Deactivate" instead of "Remove", keys rows by id, and the "Add user" card
explains that deactivated users are not listed and can be added again.

## Technical Context

**Language/Version**: TypeScript (strict), React 19

**Primary Dependencies**: MUI, React Router 7 (existing); none added

**Storage**: none (the API); the mock in memory

**Testing**: Jest, React Testing Library, `user-event`, `jest-axe`; the HTTP client over `fakeFetch`; the mock API

**Target Platform**: desktop browsers (staff)

**Project Type**: single-page web app

**Constraints**: start-up JavaScript ≤ 150 kB gzip (the Users page is already lazy; unchanged)

**Scale/Scope**: tens of staff users

## Research (Phase 0)

- **R1. Listing deactivated users.** Decision: not built (spec Clarifications). Rationale: the API has no endpoint that
  returns them (`GET /api/users`: "removed users are not listed"); a web-only list would only work against the mock.
  Alternative rejected: keep removed users in the browser after a deactivation (lost on reload, misleading).
- **R2. Where the mock keeps deactivated users.** Decision: a separate `db.removedUsers` array. Rationale: sign-in and
  the role look-ups in `runtime.ts` and `createMockApi.ts` read `db.users` as the allowlist; keeping it "active only"
  means none of them change. Alternative rejected: a `deactivatedAt` field on `AllowedUser` filtered everywhere (it is
  not in the contract, and every reader would need the filter).
- **R3. Ids in the mock.** Decision: seeded users get fixed UUID-shaped ids (stable tests); new users get the mock's
  existing `newUuid(db)`.
- **R4. `createdAt`.** Decision: decode it (the contract requires it) but do not show it; the page already shows
  "Added by".

No separate `research.md`, `data-model.md` or `contracts/`: the contract is the API's `docs/openapi.yaml` v0.4.0
(`User`), unchanged, and the only entity change is two fields on `AllowedUser` (spec, Key Entities).

## Constitution Check

| Principle | Check |
| --- | --- |
| I. Strict types | `AllowedUser.id`/`createdAt` are required strings; the decoder refuses an answer without them. ✅ |
| II. Feature architecture | Changes stay in `src/features/users/` and `src/shared/api/`; no cross-feature import. ✅ |
| III. Colocated behaviour tests | `UsersPage.spec.tsx`, `http/users.spec.ts`, `http/dto.spec.ts`, `mock/curation.spec.ts`; every acceptance scenario has an `it(...)`. ✅ |
| IV. Green build | Fast mode (the user's instruction for this work): lint, typecheck and the touched spec files per commit, `Gates (fast mode): …` in the body; full `npm run verify` once at the branch tip. ✅ |
| V. MUI + theme | Existing shared `Button`, `Card`, confirm and toast; no new styling. ✅ |
| VI. Accessibility | The Users page stays in `a11y.spec.tsx` and `focus.spec.tsx`; buttons keep accessible names ("Deactivate <email>"). ✅ |
| VII. Simplicity | Smallest change: no new component, no new request. ✅ |
| VIII. Spec-driven | This folder; one commit per task. ✅ |
| IX. Dependencies | None added. ✅ |

**Target folder**: `src/features/users/` plus `src/shared/api/` (types, decoder, mock, fixtures).

## Project Structure

### Documentation (this feature)

```text
specs/047-user-deactivation/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/requirements.md
└── test-plan.md        # last task
```

### Source Code (repository root)

```text
src/shared/api/types.ts                   # AllowedUser: id, createdAt
src/shared/api/http/dto.ts (+ .spec)      # allowedUser decoder
src/shared/api/http/users.spec.ts         # decoded users carry ids
src/test/contractFixtures.ts              # the users fixture carries id and createdAt
src/shared/api/mock/db.ts, seed.ts        # removedUsers; seeded ids
src/shared/api/mock/curation.ts (+ .spec) # deactivate, re-add, 409, 404, 400
src/features/users/components/UsersPage.tsx (+ .spec)
```

**Structure Decision**: existing single-page app layout; no new files outside this folder.

## Complexity Tracking

No violations.
