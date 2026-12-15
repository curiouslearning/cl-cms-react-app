# Feature Specification: Users page, user ids and deactivation

**Feature Branch**: `issue-47` (from `origin/develop` at `0e27d89`)

**Created**: 2026-12-11

**Status**: Ready (clarified by the agent from the issue, the API's spec 037-user-ids and the contract; see
Clarifications)

**Input**: Git Issue #47 "Users page: user ids and deactivation": the page still says "Remove"; show deactivated users
and allow re-adding them, re-adding an email brings back the same account and history; the web `AllowedUser` type has
no stable user id.

**Issue**: #47 in curiouslearning/cl-cms-express-api; the folder number matches it

**Requirements touched**: R-03 (an admin adds, changes and removes staff; removal deactivates and keeps the stable
id; re-adding the email brings back the same user). No new id.

## Scope

Web app only. The API side is merged (API spec `037-user-ids`, contract v0.4.0): `DELETE /api/users/{email}`
deactivates the user, `POST /api/users` with the email of a deactivated user brings back the same row and id, and
`GET /api/users` lists active users only. This change makes the web client, its mock and the Users page match.

Out of scope: `autoAddManifest` in the types, mock and `users.update` (issue #44 removes it); any API change.

## Clarifications

### Session 2026-12-11 (agent; no human was available to ask, answers taken from the issue, the API spec and the contract)

- Q: The issue asks to "show deactivated users". Can the page list them? → A: **No, not in this change.** The merged
  API does not return deactivated users anywhere (`GET /api/users` lists active users only, and a deactivated email
  answers 404 on `GET`, `PATCH` and `DELETE`; API spec 037, Clarifications: "A view of removed users is not asked
  for"). Showing them needs a new API endpoint, which this web-only change must not invent. The page instead says
  plainly that deactivated users are not listed and that adding their email again brings back the same account
  (FR-004). A list of deactivated users is recorded as a follow-up (API first), and is reported on the pull request.
- Q: What does the page call the action? → A: **"Deactivate"** (button, confirmation title and confirm button), and
  the toast "Deactivated", because the API keeps the account and its history (R-03). The confirmation says they can
  no longer sign in, and that adding the email again brings the same account back.
- Q: Does the page show the stable id? → A: No. The id is carried in the `AllowedUser` type (rows are keyed by it) for
  features that store user ids; staff identify people by email. Showing a UUID adds nothing for an admin.
- Q: What happens when an admin adds an email that is already active? → A: The API answers 409; the page shows the
  error in a toast and the list does not change. The mock does the same (today it silently replaces the row).
- Q: How does the page know a re-add brought an account back? → A: It doesn't need to: the answer is the same `201`
  either way. The toast stays "User added".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Deactivate a user (Priority: P1)

An admin deactivates a person who should no longer sign in. The page uses the word "Deactivate", asks first, and the
person leaves the list.

**Why this priority**: the page's wording must match what the API does; staff are managed on this page at cutover.

**Independent Test**: `UsersPage.spec.tsx` deactivates a user through the confirmation and sees the row leave.

**Acceptance Scenarios**:

1. **Given** the users list, **When** the admin presses "Deactivate" on a row, **Then** a confirmation "Deactivate
   user "<email>"?" says they will no longer be able to sign in and that adding the email again brings back the same
   account, with a destructive "Deactivate" button.
2. **Given** that confirmation, **When** the admin confirms, **Then** the toast "Deactivated" shows and the user is no
   longer listed.
3. **Given** the page, **When** it shows, **Then** no button or heading on it says "Remove".

---

### User Story 2 - Re-add a deactivated user (Priority: P1)

An admin adds the email of a person who was deactivated; the same account (same id, same history) comes back with the
role and note given now.

**Why this priority**: re-adding is how staff are brought back; it must not create a second account.

**Independent Test**: `UsersPage.spec.tsx` deactivates a user, adds the email again, and checks the account has its old
id; the mock's `users` tests check the same rules without the page.

**Acceptance Scenarios**:

1. **Given** a deactivated user, **When** the admin adds the same email (any case) with a role and note, **Then** the
   user is listed again with that role and note, and keeps the id they had before.
2. **Given** an active user, **When** the admin adds their email again, **Then** the error is shown and nothing
   changes.
3. **Given** the "Add user" card, **When** it shows, **Then** it says that deactivated users are not listed and that
   adding their email again brings back the same account and history.

---

### User Story 3 - Every user has a stable id in the web client (Priority: P1)

The web `AllowedUser` type carries the user's stable `id`, decoded from the API; the mock gives every user one.

**Why this priority**: features that store user ids (audio versions, audit log) need it on the web side too.

**Independent Test**: `http/users.spec.ts` and `http/dto.spec.ts` decode `id`; the mock's tests check ids are distinct
and survive a deactivate and re-add.

**Acceptance Scenarios**:

1. **Given** an API answer with users, **When** the client decodes it, **Then** each `AllowedUser` has its `id`; an
   answer without `id` is rejected as a contract error.
2. **Given** the mock, **When** users are listed or added, **Then** each has a distinct id, and a re-added email gets
   its old id back.

### Edge Cases

- Deactivating, changing or reading a deactivated email in the mock answers 404, as the API does.
- An admin cannot deactivate themselves: unchanged, the API refuses (400); the mock refuses too.
- Sign-in with a deactivated email in the mock is refused, as before (the person is not on the allowlist).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The web `AllowedUser` type MUST carry the user's stable `id` (and the contract's `createdAt`), decoded
  from every users answer; a missing `id` is a contract error.
- **FR-002**: The Users page MUST call the action "Deactivate" (button, confirmation, toast "Deactivated"), and MUST
  NOT say "Remove".
- **FR-003**: The deactivation confirmation MUST say the person can no longer sign in and that adding the email again
  brings back the same account.
- **FR-004**: The "Add user" card MUST say that deactivated users are not listed and that adding their email again
  brings back the same account and history.
- **FR-005**: The mock MUST follow the API: deactivation keeps the user (and id) out of the list and out of sign-in;
  adding a deactivated email brings back the same id with the request's role and note and the adding admin as
  "Added by"; adding an active email answers 409; reading, changing or deactivating a deactivated or unknown email
  answers 404; an admin deactivating themselves answers 400.
- **FR-006**: Table rows MUST be keyed by the user id.

### Key Entities

- **Allowed user**: id (stable, never shown), email, role, note, added by, added at; active while on the list.
- **Deactivated user** (mock only, since the API does not return them): the same record, kept aside so a re-add can
  bring it back.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: No text on the Users page says "Remove".
- **SC-002**: In the mock, deactivating then re-adding an email gives back the same id in 100% of cases.
- **SC-003**: Every users answer decoded by the web client carries an id.

## Assumptions

- The API contract is v0.4.0 (`User` requires `id` and `createdAt`).
- Listing deactivated users is out of scope until the API offers it (see Clarifications); the issue's "show
  deactivated users" is therefore only partly met, by the note on the page.
- `autoAddManifest` stays in the type and mock until #44 removes it (stacked on this branch).
