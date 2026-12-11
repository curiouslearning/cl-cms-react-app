---

description: "Tasks for spec 047, Users page: user ids and deactivation (React)"
---

# Tasks: Users page, user ids and deactivation (Git Issue #47)

**Input**: [spec.md](spec.md), [plan.md](plan.md); the API's `specs/037-user-ids/` and `docs/openapi.yaml` v0.4.0

**Prerequisites**: branch `issue-47` from `origin/develop` (`0e27d89`)

**Tests**: MANDATORY (Constitution III). Each code task's `it(...)` cases are written first and seen failing, then pass.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1 to US3)

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(user-deactivation): <TaskID> <summary>`,
  body `Spec: specs/047-user-deactivation/tasks.md#<TaskID>`.
- Fast mode (the user's instruction for this work): each code commit runs `npm run lint`, `npm run typecheck` and the
  spec files of the files it touches, and says so in a `Gates (fast mode): …` body line. Docs-only commits change no
  code. `npm run verify` runs once at the branch tip (T008).
- The spec artifacts are committed as `docs(user-deactivation): ...` before T001.

## Phase 1: Foundational (client type)

- [X] T001 [US3] Carry the stable user id in the web client:
  - `src/shared/api/types.ts`: `AllowedUser.id` and `AllowedUser.createdAt` (required).
  - `src/shared/api/http/dto.ts`: the `allowedUser` decoder reads both; `src/test/contractFixtures.ts`: `userJson`
    carries an `id`.
  - `src/shared/api/mock/seed.ts`: seeded users get fixed ids and a `createdAt`; `src/shared/api/mock/curation.ts`:
    a new user gets `newUuid(db)` and the time.
  - Tests first: `http/dto.spec.ts` (the decoded user has `id`; an answer without `id` is a contract error),
    `http/users.spec.ts` (listed users carry ids), `mock/curation.spec.ts` (seeded and added users have distinct ids).

**Checkpoint**: every `AllowedUser` has an id.

## Phase 2: User Stories 1 and 2 - the mock follows the API (P1)

- [X] T002 [US1] [US2] Deactivate and re-add in the mock (`src/shared/api/mock/curation.ts`, `db.ts`):
  - `remove` moves the user to `db.removedUsers` (deletes their tokens as before); unknown or deactivated email → 404;
    the caller themselves → 400.
  - `add`: an active email → 409; a deactivated email → the old record back (same id) with the request's role and
    note, `addedBy` the caller and `createdAt` now; else a new user.
  - `update` of an unknown or deactivated email → 404.
  - Tests first in `mock/curation.spec.ts`: deactivate then re-add keeps the id; 409 for an active email; 404s; 400
    for self; a deactivated user can't sign in.

## Phase 3: User Stories 1 and 2 - the page (P1)

- [X] T003 [US1] [US2] Users page says "Deactivate" (`src/features/users/components/UsersPage.tsx`):
  - Button "Deactivate" (`aria-label` "Deactivate <email>"), confirmation "Deactivate user "<email>"?" with "They will
    no longer be able to sign in. Adding the email again brings back the same account.", confirm "Deactivate", toast
    "Deactivated"; rows keyed by `id`.
  - "Add user" card note: "Deactivated users are not listed. Adding the email of a deactivated user brings back the
    same account and its history."
  - Tests first in `UsersPage.spec.tsx`: deactivate through the confirmation; no "Remove" on the page; re-adding
    brings the old id back; adding an active email shows the error and changes nothing; the note shows.

**Checkpoint**: an admin deactivates and re-adds a user; the account keeps its id.

## Phase 4: Living documents

- [ ] T004 Update `docs/specs/DEVSPEC.md` §23 Users and the leftover-terms row: ids decoded, "Deactivate", the mock's
  rules, no list of deactivated users (API); version, date, change log.
- [ ] T005 Update `docs/specs/UISPEC.md` S29 Users: "Deactivate" wording, the note, new acceptance criteria; version,
  date, change log.
- [ ] T006 Update `docs/specs/TESTSPEC.md` §29 and the HTTP/mock rows: new case counts; version, date, change log.

`docs/specs/PRD.md` is unchanged: R-03 already says removal deactivates and keeps the stable id.

## Phase 5: Polish

- [ ] T007 `CHANGELOG.md`: an entry under `[Unreleased]` → Changed, with a link to this folder.
- [ ] T008 Run `npm run verify` and `npm run test:coverage`; generate `specs/047-user-deactivation/test-plan.md` from
  `.specify/templates/test-plan-template.md` with their results (final task).

## Dependencies

T001 → T002 → T003 → T004–T006 → T007 → T008. T004–T006 touch different files [P] but are committed one at a time.
