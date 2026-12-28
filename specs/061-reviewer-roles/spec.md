# Feature Specification: Reviewer roles and login, web

**Feature Branch**: `61-reviewer-roles-web` (from `origin/develop` at `ae8a143`)

**Created**: 2026-12-28

**Status**: Ready (clarified)

**Input**: Git Issue #61 in curiouslearning/cl-cms-express-api, "F18 · Reviewer roles and login": outside reviewers
sign in with limited access: an asset reviewer checks text and audio in the languages they cover, a game reviewer
checks games.

**Issue**: #61 in curiouslearning/cl-cms-express-api. The API's part is `specs/061-reviewer-roles` there, which is
released first.

**Requirements touched**: R-59 (reviewers), R-02 (roles), R-03 (users).

## Scope

1. The two roles in the client: names, the review reads, a user's review languages (US1).
2. The reviewer's page: their languages, and the assets or the games in them, read only (US2).
3. A reviewer signs in to that page alone; staff never see it (US3).
4. An admin lets a reviewer in on Users, with their languages (US4).

Out of scope: assignments, checklists, verdicts and comments (#62: the canvas's "Reviewer view" shows them; this
builds its header and nothing that would record an answer); invitations by email; any other sign-in than today's.

**Off until the owner says so** (decision of 28 Dec 2026): nobody is a reviewer until an admin adds them on Users.
That is the one place reviewers are let in. No seed or setting makes one.

## User Scenarios & Testing

### US1: The client knows reviewers (P1)

1. **Given** the API answers a session or a user with a reviewer role, **Then** the client keeps it; a role it does
   not know is still read as contributor.
2. **Given** the mock, **When** a reviewer calls anything but the review reads of their role, **Then** it answers 403,
   as the API does; **when** staff call a review read, **then** 403 too.
3. **Given** a reviewer in the mock, **Then** the review reads answer only for the languages the admin gave them.
4. **Given** an API without review languages, **Then** a user reads as having none.

### US2: The review page (P1)

1. **Given** an asset reviewer with languages, **When** the page opens, **Then** it shows the first language's letters:
   text, picture and a player for each recording, or that there is none; they can choose another of their languages and
   words, syllables or sentences, and page through a long list.
2. **Given** a game reviewer with languages, **Then** it shows the games of the language that are live, with the title
   and the version of each part as they were published.
3. **Given** a reviewer with no language, **Then** the page says none is assigned yet and whom to ask.
4. **Given** a read that fails, **Then** the message shows with "Try again".
5. No control on the page changes anything.

### US3: Reviewers and staff each see their own CMS (P1)

1. **Given** a reviewer signs in, **Then** they land on `/review`, under a header with the CMS's name, "Review", who
   they are, their role, Appearance and "Sign out"; no sidebar, no language picker, and no staff request is sent.
2. **Given** a reviewer opens any other address, **Then** they go to `/review`.
3. **Given** staff open `/review`, **Then** they go to `/`; their menu and pages are as before.

### US4: An admin lets a reviewer in (P1)

1. **Given** Users, **When** the admin picks "Asset reviewer" or "Game reviewer" as the permission level, **Then** the
   languages show as checkboxes, and "Add user" sends the chosen ones; for a staff level none show and none are sent.
2. **Given** a reviewer in the list, **Then** the row names their languages, and "Change languages" opens a dialog that
   saves another choice.
3. **Given** a deactivated reviewer, **When** they are reactivated, **Then** their languages come back too.
4. **Given** a server whose `REVIEWERS_ENABLED` is off (the default), **Then** no reviewer level or role is offered, a
   reviewer's row still shows theirs, and a refusal by the server is shown.
5. **Given** a change between a staff role and a reviewer role, **Then** the page says what is lost and asks first.
6. **Given** a language deleted since the page loaded, **When** a reviewer's languages are saved, **Then** it is left out.
7. **Given** a user whose role another admin changed since the page loaded, **When** their role or languages are
   changed, **Then** nothing is saved, the reason shows and the list loads again.
8. **Given** a reviewer whose languages another admin changed while "Change languages" was open, **When** it is saved,
   **Then** the same happens, so a language just taken away is not given back.

## Requirements

- **FR-001** `ROLES` holds the two reviewer roles beside the three staff roles; reviewers may not edit and have no menu.
- **FR-002** `api.review`: `languages()`, `assets(query)`, `games(language)`.
- **FR-003** `AllowedUser.reviewLanguages`; sent on add and update only when given.
- **FR-004** `/review`, for reviewers only; every other signed-in route, for staff only.
- **FR-005** The Users page's level options, language choice and row.
- **FR-007** `SessionUser.canAddReviewers`, from `GET /api/me`'s `permissions.canAddReviewers`; missing means no.
- **FR-006** No axe violation on the reviewer's page, for each role.

## Clarifications (session 2026-12-28, answered by the author)

- Q: May staff open the review page? A: No. The API refuses them its reads, and they have the full pages.
- Q: The canvas's header names the reviewer's language. A: The page's own picker does, as a reviewer may have several.
- Q: Which language opens first? A: The first in the CMS's order; it is not remembered on the device.
- Q: Mock mode's role picker? A: It offers the two reviewer roles as well, so they can be tried on sample data. A mock
  reviewer has no language until one is added on Users with languages: the sample data holds no reviewer.
- Q: May the admin change staff to a reviewer in the row? A: Yes, as any role; they then have no language until one is
  chosen, and see nothing.
- Q: Which games? A: Published ones only (product owner, 28 Dec 2026); the API decides, by its live revision, and the mock does the same.
- Q: Is a level hidden or disabled where reviewers are off? A: Hidden: until the setting is on, staff see no change.

## Assumptions

- The web is released after the API: before it, the API refuses the two roles (400) and changes nothing.
- An older web shows a reviewer the contributor's menu, every page of which the API refuses.
