# Feature Specification: Users page, active and deactivated users

**Feature Branch**: `117-users-status` (from `origin/develop` at `e182484`)

**Created**: 2026-12-16

**Status**: Ready (clarified and analysed by the agent)

**Input**: Git Issue #117 "Users page: show who is active and who is deactivated", its web part: "status in the Users
list, and reactivate from the row". Decided 16 Dec 2026: one Users list shows every user, with whether each is active
or deactivated. Today the page says "Deactivated users are not listed." because the API returned active users only;
the API half (the API's `specs/117-users-status`, its own pull request) adds `GET /api/users?status=all` and, on every
user, `status` and `deactivatedAt`.

**Issue**: #117 in curiouslearning/cl-cms-express-api; the folder number matches it. This folder is the web half.

**Requirements touched**: R-03 (an admin manages the allowlist; the API's PRD extends it in the same issue: the admin
sees every user, active or deactivated). R-02 (admin only) and R-46 (accessibility) are kept.

## Clarifications

### Session 2026-12-16 (clarify, answered by the agent from the issue, the code and the living documents)

- Q: Does "Reactivate" ask for confirmation first? → A: **Yes, always** (George's decision, 16 Dec 2026, after the
  independent review of #39; the agent had first answered no). Like Deactivate, it asks: title `Reactivate user
  "<email>"?`, body "They will be able to sign in again as <Role>.", a non-destructive "Reactivate" button and
  "Cancel". Cancel sends nothing and returns focus to the row's "Reactivate".
- Q: Which role and note does a reactivated user get? → A: **The ones the row shows**, the user's last entry (the API
  keeps them on the deactivated row). The client re-adds the email (`POST /api/users`, which brings back the same
  account) with that role and note. To bring someone back with another role, the admin changes it on the active row
  afterwards, or uses "Add user" as before.
- Q: In what order are active and deactivated users listed? → A: **One list, by email, as the API gives it.** The
  status column says which is which; no grouping and no filter (tens of users, YAGNI).
- Q: What does the page show if the API does not send `status` yet (an API from before its #117 half)? → A: The
  decoder reads a missing `status` as `active` and a missing `deactivatedAt` as null, as it already does for fields the
  API adds in parallel (the public audio links, spec 011). Such an API ignores `?status=all` and answers the active
  users, so the page shows them, all "Active", and works as before; nothing breaks while the two halves merge.
- Q: The card is titled "Allowed users"; deactivated people are not allowed in. What is it called now? → A: **"All
  users"**, and the "Add user" card's note becomes "Deactivated users stay listed. Reactivate brings back the same
  account and its history." The status chip is green "Active" or grey "Deactivated" (theme status tones), always with
  the word; a deactivated row adds the local time it was deactivated.

### Session 2026-12-16 (analyze, answered by the agent)

- Q: Every FR has a task? → A: FR-009 in T001 (fields, decoder, mock records) and T002 (the `status=all` read and the mock's list); FR-001 to FR-008 in T002 (FR-008's jest-axe case with a deactivated
  row); the documents in T003 to T008. No contradiction with the living documents: UISPEC S29's "never shows
  deactivated users (the API does not return them)" and the "Add user" note are exactly what this change replaces
  (T005), and DEVSPEC section 23's "the page cannot list them" likewise (T004).
- Q: Does Reactivate need a new client method? → A: No: it is `users.add` with the row's email, role and note; the
  mock and the API already bring back the same id on a re-add (spec 047). One method less to keep.

## Scope

Front end only: the Users page (S29), its API client (`UsersApi.list` and `AllowedUser`), the mock, and the contract
snapshot. Out of scope: a separate filter or search on the page, showing who deactivated a user, and any change to
adding, changing a role or deactivating beyond what the status needs.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See who is active and who is deactivated (Priority: P1)

An admin opens Users. The list shows every user, including the ones who were deactivated. Each row says in words
whether the person is Active or Deactivated, and for a deactivated person since when.

**Why this priority**: the issue's purpose; today a deactivated person vanishes from the page.

**Independent Test**: with one deactivated user in the data, open Users: their row reads "Deactivated" with the date,
the others "Active".

**Acceptance Scenarios**:

1. **Given** active users and one deactivated user, **When** the page opens, **Then** every user is listed, each row
   shows "Active" or "Deactivated", and the deactivated row shows when it was deactivated.
2. **Given** an admin deactivates a user, **When** the deactivation answers, **Then** the user stays in the list,
   now "Deactivated", and focus returns to the row's action (now "Reactivate").
3. **Given** a deactivated row, **Then** its role is shown as text, not as a select (a deactivated user's role cannot
   be changed), and it offers "Reactivate" instead of "Deactivate".

---

### User Story 2 - Bring a deactivated user back from the row (Priority: P1)

The admin presses "Reactivate" on a deactivated row and confirms. The same account comes back (same id and history),
with the role and note it had, and the row reads "Active" again.

**Why this priority**: the issue asks for it; until now the admin had to type the email into "Add user".

**Independent Test**: reactivate a deactivated user and confirm: "Reactivated" shows, the row reads "Active" with the same role,
and the account's id is unchanged.

**Acceptance Scenarios**:

1. **Given** a deactivated user, **When** the admin presses "Reactivate", **Then** a confirmation names the user and
   the role it restores; **When** they confirm, **Then** "Reactivated" shows, the row is "Active" with the role and
   note it had and the same id, and focus returns to the row's action (now "Deactivate"). Cancel sends nothing and
   returns focus to "Reactivate".
2. **Given** a reactivation in flight, **When** "Reactivate" (or "Deactivate") is pressed again, **Then** nothing more
   is sent; the busy row reads "Reactivating…".
3. **Given** the reactivation fails, **When** it answers, **Then** the error shows as a toast and the row stays
   "Deactivated".

### Edge Cases

- Nobody deactivated: every row reads "Active"; the page looks as before apart from the status column.
- The admin's own row is always active: it shows "You" and no action, as today.
- Adding the email of a deactivated user through "Add user" still brings back the same account, with the role and
  note of the form.
- The list fails to load: the error with "Try again", as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The Users list (card "All users") MUST show every user, active and deactivated, in one table, in the
  order the API gives (by email).
- **FR-002**: Each row MUST say its status in words ("Active" or "Deactivated"); colour may add to it but never carry
  it alone. A deactivated row MUST also show when the user was deactivated.
- **FR-003**: A deactivated row MUST show the role as text and offer "Reactivate"; an active row keeps the role select
  and "Deactivate"; the admin's own row keeps the role as text and "You".
- **FR-004**: "Reactivate" MUST ask for confirmation (naming the user and the role it restores), then bring back the
  same account with the role and note the row shows, then show "Reactivated" and the row as "Active".
- **FR-005**: One deactivation or reactivation at a time: from the press (after the confirmation) until the list has
  reloaded, the busy row's button says "Deactivating…" or "Reactivating…" and every row action is `aria-disabled`.
- **FR-006**: After a deactivation or a reactivation, focus MUST return to that row's action button (the row stays);
  after a cancelled confirmation, to the button that opened it.
- **FR-007**: The "Add user" card's note MUST no longer say deactivated users are not listed; it says they stay listed
  and can be reactivated from their row.
- **FR-008**: The page MUST pass the `jest-axe` check with deactivated rows present, and use theme tokens only.
- **FR-009**: The client MUST read `GET /api/users?status=all` and decode `status` and `deactivatedAt` on every user;
  the mock MUST answer the same (deactivated users kept, with when).

### Key Entities

- **AllowedUser**: gains `status` (`active` or `deactivated`) and `deactivatedAt` (null while active).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An admin can tell, for every person who was ever given access, whether they can sign in now, from one
  page, without typing anything.
- **SC-002**: Bringing a deactivated person back takes one press on their row and a confirmation (was: typing their
  email, role and note into "Add user").
- **SC-003**: Every status is readable without colour (words on each row), and the page has no `jest-axe` violation.

## Assumptions

- The API half of #117 merges into the API's `develop` before or with this one. Against an API without it the page
  lists the active users only, all "Active" (see Clarifications).
- Tens of users: no paging or filter is needed on the page.
