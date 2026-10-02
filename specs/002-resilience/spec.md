# Feature Specification: CMS Resilience

**Feature Branch**: `002-resilience`

**Created**: 2026-10-02

**Status**: Draft

**Input**: User description (from the orchestrator, MIGRATION.md §4): "Route-level error boundaries (`errorElement`)
for render errors and failed lazy-chunk loads, with a retry/reload action. Telling 'server unreachable' apart from
'signed out': `getSession` failing because of a network or 5xx error must not silently show the sign-in page. A toast
when sign-out fails. An automated keyboard-only path check for the main flows where it's practical with RTL +
user-event (no new dependency unless the constitution's dependency checklist passes). Also fix the coverage gaps
where they touch these areas (`src/app` branches, `DeliveryStatusProvider`). Add a `NetworkError` that the mock can
simulate, so the unreachable-vs-signed-out handling is tested now and the HTTP client of spec 003 just throws it."

## Context

Spec 001 rebuilt the CMS admin page as a single-page app running on mock data. A review found four places where a
failure is either hidden or ends in a dead end:

- A section that crashes while rendering, or whose code can't be downloaded (for example after a new release replaced
  the files, or the connection dropped), shows the router's default developer error screen. There is no way back
  except reloading by hand.
- When the CMS can't reach the server at start-up, it shows the sign-in screen as if the person were signed out. They
  then sign in again, which fails or loops, and nobody learns the server is down.
- When signing out fails, nothing happens and nothing is said.
- Keyboard-only use of the main flows (success criterion SC-005 of spec 001) has never been checked.

This feature fixes these, with no change to what each role may do. It still runs against the mock. The mock gains a
way to simulate an unreachable server, so this behavior is tested before the real server client (spec 003) exists.

## Clarifications

### Session 2026-10-02 (autonomous run; defaults chosen by the agent, open to review in the PR)

- Q: Which start-up failures count as "the server is unavailable" rather than "signed out"? → A: Only an answer from
  the server saying nobody is signed in (no user), or a "session ended" (401) answer, means signed out. Every other
  failure (no connection, a server error, or any other unexpected answer) means unavailable.
- Q: Does the "server unavailable" screen retry by itself? → A: No. It offers a Retry action. Automatic retrying is
  left for later; it is not needed to stop the misleading sign-in screen.
- Q: After sign-out fails, is the person still signed in? → A: Yes. They stay where they are, still signed in, and see
  an error message saying signing out failed, with the reason. If the failure is "session already ended", the
  existing session-expired path applies instead and no extra message is shown.
- Q: What does "retry" do on a section error? → A: For a crash while rendering, "Try again" renders the section again
  without reloading the page. For code that couldn't be downloaded, retrying in place cannot work, so the action is
  "Reload page". "Reload page" is offered for both.
- Q: Which flows does the keyboard-only check cover? → A: Signing in, moving between sections, adding a language,
  deleting a language through its confirmation dialog, creating an MCP token and dismissing the token dialog, and
  signing out. File uploads are excluded: picking a file opens the operating system's file chooser, which an
  automated in-page check can't drive.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tell "server unavailable" apart from "signed out" (Priority: P1)

A staff member opens the CMS while the server can't be reached (it is down, or their connection dropped). Instead of
the sign-in screen they see a clear message that the CMS server can't be reached, with the reason and a Retry action.
When the server is back, Retry continues as normal: they reach their section if they still have a session, or the
sign-in screen if not.

**Why this priority**: the misleading sign-in screen sends people round in circles and hides an outage. It is the
most likely failure once the real server is connected.

**Independent Test**: With the mock set to "unreachable", open any address; then set it back and press Retry.

**Acceptance Scenarios**:

1. **Given** the server can't be reached, **When** I open any CMS address, **Then** I see a "Can't reach the CMS
   server" message with the reason and a Retry action, and neither the sign-in screen nor any section is shown.
2. **Given** the server answers with a server error at start-up, **When** I open the CMS, **Then** I see the same
   unavailable message, not the sign-in screen.
3. **Given** I see the unavailable message and the server is reachable again, **When** I press Retry and I have a
   session, **Then** the section at the address I opened is shown.
4. **Given** I see the unavailable message and the server is reachable again, **When** I press Retry and I have no
   session, **Then** I see the sign-in screen, and after signing in I land on the address I opened.
5. **Given** I press Retry and the server is still unreachable, **When** the attempt fails, **Then** the unavailable
   message stays, and while the attempt runs I'm told it is checking again.
6. **Given** the server answers that nobody is signed in, **When** I open the CMS, **Then** I see the sign-in screen as
   before (no unavailable message).
7. **Given** I am signed in and the server becomes unreachable, **When** a section loads its data, **Then** the section
   shows that the CMS server can't be reached, and I am not signed out.

---

### User Story 2 - Recover from a section that fails to load or crashes (Priority: P1)

A staff member opens a section whose code fails to download, or which crashes while showing its content. The header
and navigation stay usable, and the section area explains what went wrong in plain words with a way to recover. A
failure outside any section (for example in the page frame itself) shows a full-page version of the same message.

**Why this priority**: today such a failure shows a developer error screen and strands the person.

**Independent Test**: Make one section's code fail to download, and another section crash while rendering; open each.

**Acceptance Scenarios**:

1. **Given** a section's code can't be downloaded, **When** I open that section, **Then** the header and navigation
   are still shown, and the section area says the section couldn't be loaded, that a newer version may have been
   released or the connection dropped, and offers "Reload page".
2. **Given** a section crashes while rendering, **When** I open that section, **Then** the header and navigation are
   still shown, and the section area says something went wrong while showing the section, with the error's message,
   and offers "Try again" and "Reload page".
3. **Given** a section crashed and the cause has gone away, **When** I press "Try again", **Then** the section is
   shown normally without reloading the page.
4. **Given** a section shows an error, **When** I choose another section in the navigation, **Then** that section is
   shown normally.
5. **Given** a failure happens outside any section, **When** it occurs, **Then** a full-page error message with
   "Reload page" is shown instead of the developer error screen.
6. **Given** any of these error messages is shown, **When** I use assistive technology, **Then** it is announced as an
   alert and the actions are reachable and usable with the keyboard.

---

### User Story 3 - Know when signing out failed (Priority: P2)

A staff member presses Sign out, but the request fails. They see an error message saying signing out failed, with the
reason, and they stay signed in on the page they were on, so they can try again.

**Why this priority**: a silent failure leaves a person believing they signed out on a shared machine.

**Independent Test**: Make the next request fail, then press Sign out.

**Acceptance Scenarios**:

1. **Given** signing out will fail, **When** I press Sign out, **Then** I see an error message "Couldn't sign out:"
   followed by the reason, and I am still signed in on the same page.
2. **Given** signing out failed once, **When** I press Sign out again and it works, **Then** I return to the sign-in
   screen.
3. **Given** my session has already ended, **When** I press Sign out and the server reports that, **Then** I return
   to the sign-in screen with the session-expired notice, and no "Couldn't sign out" message is shown.

---

### User Story 4 - Complete the main flows with the keyboard only (Priority: P2)

A staff member who uses only a keyboard can sign in, move between sections, add and delete a language, create an MCP
token and dismiss the token dialog, and sign out, using Tab, Shift+Tab, Enter, Space and Escape. Each of these steps is
checked automatically so it stays true.

**Why this priority**: keyboard access is required (WCAG 2.2 AA, SC-005 of spec 001) and had no check.

**Independent Test**: The automated keyboard checks run with the rest of the test suite; each flow uses only key
presses after the page has loaded.

**Acceptance Scenarios**:

1. **Given** I am on the sign-in screen in mock mode, **When** I Tab to a role and press Enter, **Then** I am signed in.
2. **Given** I am signed in, **When** I Tab to a section in the navigation and press Enter, **Then** that section is
   shown and marked as the current page.
3. **Given** I am on Languages as an editor, **When** I Tab to "Add language", press Enter, type the fields, and press
   Enter in the form, **Then** the language is added.
4. **Given** a language that can be deleted, **When** I Tab to its Delete action and press Enter, **Then** a
   confirmation dialog opens with focus inside it; Escape closes it without deleting, and confirming with the keyboard
   deletes the language.
5. **Given** I am on MCP tokens, **When** I fill the create form and submit it with the keyboard, **Then** the token
   dialog opens with focus inside it, and I can close it with the keyboard, after which focus is back on the page.
6. **Given** I am signed in, **When** I Tab to Sign out and press Enter, **Then** I return to the sign-in screen.
7. **Given** the unavailable message or a section error message is shown, **When** I press Tab, **Then** focus reaches
   its action, and Enter performs it.

---

### Edge Cases

- The server is unreachable when Retry is pressed: the message stays, with the latest reason.
- The server becomes unreachable while signed in: sections show their own error; the person is not signed out and the
  delivery banner shows its existing error state and keeps retrying.
- The server reports "session ended" at start-up: treated as signed out (sign-in screen, no expired notice), as before.
- A section crashes again after "Try again": the error message is shown again.
- Code for a section fails to download after a new release: "Reload page" fetches the current version.
- Sign-out fails because the server is unreachable: the "Couldn't sign out" message names the connection problem.
- Something other than an error object is thrown: a generic "Something went wrong" message is shown.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The CMS MUST distinguish "signed out" (the server says no one is signed in, or the session ended) from
  "server unavailable" (any other failure while checking the session at start-up) and MUST NOT show the sign-in
  screen for the latter.
- **FR-002**: The "server unavailable" screen MUST show the reason, a Retry action, and a checking state while a retry
  runs. A successful retry MUST continue to the requested address (signed in) or to sign-in (signed out), keeping the
  requested address for after sign-in.
- **FR-003**: The data layer MUST report "the server can't be reached" as its own kind of failure, separate from server
  errors and session expiry, with a user-facing message. The mock MUST be able to simulate it, both for a single call
  and for every call until switched back.
- **FR-004**: A failure to download a section's code MUST show, inside the signed-in frame, a message that explains it
  and offers "Reload page".
- **FR-005**: A crash while rendering a section MUST show, inside the signed-in frame, a message with the error's text,
  "Try again" (renders the section again without a page reload) and "Reload page".
- **FR-006**: A failure outside any section MUST show a full-page error message with "Reload page".
- **FR-007**: Error messages from FR-001 to FR-006 MUST be announced as alerts and their actions MUST be keyboard
  operable.
- **FR-008**: When signing out fails for any reason other than an ended session, the CMS MUST show an error message
  "Couldn't sign out: <reason>" and keep the person signed in on the current page.
- **FR-009**: The flows listed in User Story 4 MUST be covered by automated checks that use only keyboard input after
  the page has loaded.
- **FR-010**: No role gains or loses any capability, and no address changes.

### Key Entities

- **Session state**: loading, signed out (with "not configured" and "expired" flags), signed in (with the user), and
  the new **unavailable** state (with the reason). Only signed in shows the CMS frame.
- **Network failure**: a failed request that never got an answer from the server, distinct from a server error (an
  answer with an error) and from session expiry.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In every simulated outage at start-up (no connection, server error), the sign-in screen is shown 0 times
  and the unavailable message 100% of the time.
- **SC-002**: Every section-level failure (code download or render crash) keeps the header and navigation usable, and
  the person can reach another section in one action.
- **SC-003**: 100% of failed sign-out attempts (other than an ended session) produce a visible, announced message.
- **SC-004**: All seven keyboard scenarios of User Story 4 pass as automated checks, using no pointer input.
- **SC-005**: Lint, type checking, tests and the production build pass. Coverage of the app shell's branches and of the
  delivery status polling rises from 50% to at least 80%.
- **SC-006**: Swapping in the real server client later needs no change to pages: it only has to report network
  failures with the new failure kind.

## Assumptions

- The real server client (spec 003) reports a request that got no answer with the new network failure kind, a 5xx
  answer as a server error with its status, and a 401 as session expiry, as spec 001's contract already requires.
- The real server answers the session check with "no user" (not an error) when nobody is signed in. This is being
  added to the API contract review.
- The automated keyboard checks run in the test environment's simulated browser. They prove focus order and key
  handling, but not visible focus styles or screen-reader output; those stay manual checks.
- Out of scope: automatic retrying, offline mode, error reporting to a monitoring service, focus moving to the main
  heading after navigation, and the real server client itself.
