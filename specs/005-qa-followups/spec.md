# Feature Specification: QA Follow-ups

**Feature Branch**: `005-qa-followups`

**Created**: 2026-10-06

**Status**: Draft

**Input**: Orchestrator, from the first browser QA run (`docs/qa/happy-path-2026-10-06/report.md`), still reproducing
after the MUI migration: "D-1 sign-in redirect; D-2 local times with a tooltip; request ids on every error toast; a
plain-language outage screen; a visible upload busy state. Spec 005 must also stay within the size gate."

## Clarifications

### Session 2026-10-06

- Q: After a deliberate sign-out, where does the next person land? → A: The default page (Languages). The page they
  were on is not remembered.
- Q: After the session expires and someone signs in again? → A: Back to the page they were on, but only if the person
  signing in is the one whose session expired; anyone else lands on the default page.
- Q: Opening a bookmarked address while signed out (no earlier session in this tab)? → A: Unchanged from spec 001:
  after signing in, the person goes to that address.
- Q: Which time convention? → A: Local time everywhere, as the banner and Publish already use. Table cells keep the
  compact `YYYY-MM-DD HH:mm` form, in local time, with the full local date, time and time zone in a tooltip (`title`).
- Q: Which errors show the request id? → A: Every API error answer that carries one (`X-Request-Id`), 4xx included,
  in the same form as today: the message ends with `(request <id>)`. This changes spec 003's rule (5xx and 429 only).
  The session-expired answer (401) never shows a toast, so it is unaffected.
- Q: What does the outage screen say? → A: A plain sentence chosen by what happened (no answer at all; the server or
  its gateway not responding, 502/503/504; another server error; an unexpected answer), then the technical detail
  ("HTTP 502", the request id) in smaller text below.
- Q: What does the upload button show while it works? → A: Its label stays (its accessible name and the keyboard focus
  stay put, `aria-disabled` as today); a spinner appears in it, and a polite status line next to it says "Uploading…".
  Byte-level progress is out of scope: `fetch` reports no upload progress.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The next person starts in the right place (Priority: P1)

Two people share a browser. After one signs out, the next one to sign in starts on the default page, not on the
previous person's last page (which may be one they aren't allowed to open). Someone whose session merely expired
returns to where they were.

**Why this priority**: it is the only defect (D-1) that shows a wrong screen ("Not authorized").

**Independent Test**: Sign in as admin, open User Management, sign out, sign in as user: Languages opens.

**Acceptance Scenarios**:

1. **Given** an admin on `/users`, **When** they sign out and a user signs in, **Then** the user lands on `/languages`.
2. **Given** a user on `/inventory` whose session expires, **When** the same user signs in again, **Then** they return
   to `/inventory`.
3. **Given** a user on `/inventory` whose session expires, **When** a different person signs in, **Then** they land on
   `/languages`.
4. **Given** nobody signed in and a bookmarked `/manifests`, **When** someone signs in, **Then** they go to
   `/manifests` (spec 001 behavior, unchanged).

---

### User Story 2 - Times read the same everywhere (Priority: P2)

Table times (MCP token "Created", manifest "Last edited") use local time like the rest of the CMS, with the full
date, time and time zone on hover or focus.

**Why this priority**: a cosmetic inconsistency (D-2) that can mislead by hours.

**Independent Test**: In a non-UTC time zone, the token "Created" cell shows local time and its tooltip names the zone.

**Acceptance Scenarios**:

1. **Given** a token created at `2026-10-06T04:41:00Z` and a browser in UTC+8, **When** the token list shows,
   **Then** the "Created" cell reads `2026-10-06 12:41` and its tooltip gives the full local date and time with the
   time zone.
2. **Given** the same for a manifest's "Last edited", **Then** it reads the same way.

---

### User Story 3 - Errors can be reported (Priority: P2)

Every error message from the server that has a request id shows it, so a tester or editor can quote it.

**Independent Test**: A refused slug reservation (409) shows "… (request <id>)".

**Acceptance Scenarios**:

1. **Given** the server refuses a request with a 4xx and an `X-Request-Id`, **When** the toast shows, **Then** it
   ends with `(request <id>)`.
2. **Given** a 5xx, 429 or unexpected answer, **Then** the behavior is unchanged (the id is shown).
3. **Given** an answer without `X-Request-Id`, **Then** no id is shown.

---

### User Story 4 - The outage screen explains itself (Priority: P3)

"Can't reach the CMS server" says what happened in plain words; the technical detail stays available in smaller text.

**Acceptance Scenarios**:

1. **Given** the gateway answers 502 (or 503, 504), **Then** the screen says the server isn't responding right now,
   and shows "HTTP 502" (and the request id, if any) as detail.
2. **Given** no answer at all, **Then** it says the server didn't answer (check the connection).
3. **Given** another server error (500), **Then** it says the server reported an error; detail as above.
4. **Given** the session answer is malformed, **Then** it says the server sent an unexpected answer.

---

### User Story 5 - Uploads look busy while they work (Priority: P3)

While an upload is in flight, its button shows a spinner and a status line says "Uploading…"; the button keeps its
label and focus and ignores further presses (`aria-disabled`, unchanged).

**Acceptance Scenarios**:

1. **Given** an upload in flight, **Then** its button shows a spinner and the status "Uploading…" is announced
   politely; **When** it ends, both disappear.
2. **Given** an upload in flight, **When** the button is pressed again, **Then** nothing is sent and focus stays on it
   (spec 003 behavior, unchanged).

### Edge Cases

- A session that expires on the sign-in page itself: nothing is remembered.
- An unparseable timestamp shows as it came (as `fmtTime` does), with no tooltip.
- A 401 still returns to sign-in without a toast.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: After a deliberate sign-out, the next sign-in MUST land on the default page.
- **FR-002**: After a session expiry, the next sign-in MUST return to the remembered page only for the same person;
  anyone else MUST land on the default page.
- **FR-003**: Table timestamps MUST be shown in local time as `YYYY-MM-DD HH:mm`, with the full local date, time and
  time zone as a tooltip.
- **FR-004**: Every API error with an `X-Request-Id` MUST show it as `(request <id>)` at the end of its message.
- **FR-005**: The outage screen MUST show a plain-language reason, with the technical detail in smaller text.
- **FR-006**: An upload in flight MUST show a spinner and a polite "Uploading…" status, keeping its label, focus and
  `aria-disabled`.
- **FR-007**: Initial JS MUST stay within the size gate (150 kB gzip, `npm run verify`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The D-1 reproduction lands on Languages.
- **SC-002**: No table time differs from the banner's convention.
- **SC-003**: The 4xx toasts from the QA run (409 reserve, 400 self-demote/remove) show request ids.
- **SC-004**: `npm run verify` passes, size gate included; axe and keyboard checks stay green.

## Assumptions

- The default page is the CMS home (`/`, which opens Languages).
- "The same person" means the same email as the expired session's user.
- The mock API sends no request ids; request-id behavior is tested against the HTTP client.
