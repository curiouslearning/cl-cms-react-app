# Feature Specification: Firebase Authentication (Google sign-in)

**Feature Branch**: `010-firebase-auth` (stacked on `009-cms-pickers` at 0627548)

**Created**: 2026-10-21

**Status**: Draft

**Input**: Orchestrator task: "Add Firebase Authentication (Google sign-in) to cl-cms-app's HTTP mode, alongside the
existing mock role picker, so the deployment can switch between mock auth, a dedicated Firebase project and a common
(shared) Firebase project without rebuilding the SPA. The API tells the SPA which provider is active and hands it the
Firebase web config." The API side is cl-cms-express-api `012-firebase-auth`, built in parallel against the same
contract ([contracts/session-contract.md](./contracts/session-contract.md)).

## Clarifications

### Session 2026-10-21, resume (answers from the orchestrator and cl-cms-express-api 012)

- Q: Which endpoint reads the session? → A: `GET /api/me`, as today; the API returns the `firebase` settings there and
  on the sign-in answer.
- Q: What if the server can't check Google sign-ins right now (it can't fetch Google's public keys)? → A: It answers
  503 `SERVICE_UNAVAILABLE`; the CMS says Google sign-in is temporarily unavailable and to try again in a moment, not
  that the token was refused.
- Q: The umbrella `firebase` package or the scoped `@firebase/app` + `@firebase/auth`? → A: The scoped packages
  (accepted: clean audit, same modular API).

### Session 2026-10-21 (settled from the task and the existing specs; no human questions were needed)

- Q: How does the CMS know whether to show the role picker or Google sign-in? → A: From the session answer's
  `provider`. `mock` shows the role picker as today; `firebase` shows "Sign in with Google". Nothing is decided at
  build time, so one build serves all three deployments (mock auth, a dedicated Firebase project, a common Firebase
  project with a tenant).
- Q: Where does the Firebase web config come from? → A: From the same session answer (`firebase: { apiKey,
  authDomain, projectId, tenantId }`). No `VITE_*` setting is added. The web config is public by design: it identifies
  the project, it doesn't authorize anything.
- Q: What is the CMS session after Google sign-in? → A: The API's usual httpOnly session cookie, set when the app hands
  it the Google ID token. Google's own sign-in state only produces that token; it is kept in memory for the tab, never
  stored by the app, and ended when the person signs out.
- Q: What happens to a Google account that isn't allowed in the CMS? → A: The sign-in page says that the account
  (its email shown) isn't allowed in the CMS and how to get access (ask a CMS admin to add it under Users), and lets
  the person try a different account. The account picker always opens, so another account can be chosen.
- Q: Which failures can be retried? → A: A rejected or expired Google token, a sign-in window closed before finishing,
  a sign-in window blocked by the browser, a network failure, and the server being temporarily unable to check Google
  sign-ins (503, it can't fetch Google's keys). Each shows its own plain message and the "Sign in
  with Google" button stays available.
- Q: Does signing out end the Google sign-in too? → A: Yes. Signing out ends the CMS session and the Google sign-in in
  the tab, so the next person picks their own account. As today (spec 005, D-1), the next person starts on the CMS
  home page, never on the page the previous person was on.
- Q: How can the firebase path be used without a real Google account (tests, local development)? → A: The in-browser
  mock can report `provider: firebase` and uses a fake Google sign-in that signs in as an account on the mock's
  allowed-users list (or any email set from the console), including its failures. The console handle (`cmsMock`) is
  only exposed by the development server, as today, so the deployed mock-mode test site keeps the role picker. The
  real Google sign-in code is never loaded in mock mode.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in with Google (Priority: P1)

A CMS editor opens the CMS deployed against an API that uses Firebase sign-in. The sign-in page offers "Sign in with
Google". They choose their Curious Learning Google account in Google's window and land in the CMS, on the page they
originally asked for.

**Why this priority**: without it, a Firebase-configured deployment can't be used at all.

**Independent Test**: point the app at a session answer with `provider: firebase`, click "Sign in with Google", let a
fake Google sign-in return a token the server accepts, and check the person is signed in and sent to the requested
page.

**Acceptance Scenarios**:

1. **Given** the server reports `provider: firebase` and nobody is signed in, **When** the sign-in page shows, **Then**
   it offers a "Sign in with Google" button and no role picker.
2. **Given** that page, **When** the person clicks "Sign in with Google", **Then** Google's account picker opens (always
   asking which account), using the Firebase project the server named, and the tenant when the server named one.
3. **Given** the person chose an allowed account, **When** Google returns, **Then** the CMS hands the Google ID token to
   the server, the person is signed in with the role the server reports, and they continue to the page they first
   asked for (or the CMS home page).
4. **Given** sign-in is in progress, **When** the person looks at the button, **Then** it shows that sign-in is under
   way and can't be clicked again until it finishes.
5. **Given** the server reports `provider: mock`, **When** the sign-in page shows, **Then** it shows the role picker
   exactly as before and no Google button.
6. **Given** the CMS is first opened, **When** the start-up screen loads, **Then** the Google sign-in code has not been
   downloaded: it loads only for a Firebase-configured server's sign-in page.

---

### User Story 2 - Understand why sign-in failed (Priority: P1)

Sign-in can fail: the account isn't on the CMS's allowed list, the Google window was closed or blocked, the token was
refused, or the network dropped. The person sees what happened and what to do next.

**Why this priority**: a silent or vague failure leaves people stuck at the door; the allowlist refusal in particular
needs a way forward.

**Independent Test**: make each failure happen with the fake Google sign-in or the server's answer and check the
message shown and that "Sign in with Google" still works afterwards.

**Acceptance Scenarios**:

1. **Given** a valid Google account that isn't on the CMS's allowed list (server answers 403), **When** sign-in
   finishes, **Then** the page says that this account, with its email, isn't allowed in the CMS, says to ask a CMS
   admin to add it under Users, and offers to sign in with a different account; nobody is signed in.
2. **Given** the server refuses the token as invalid, expired or unverified (401), **When** sign-in finishes, **Then**
   the page says Google sign-in couldn't be verified and to try again, and it doesn't claim a session expired.
3. **Given** the person closes Google's window before finishing, **When** the window closes, **Then** the page says
   sign-in was cancelled and to try again.
4. **Given** the browser blocks Google's window, **When** sign-in starts, **Then** the page says the window was blocked
   and to allow pop-ups for this site and try again.
5. **Given** the network fails (talking to Google, loading the sign-in code, or reaching the server), **When** sign-in
   fails, **Then** the page says the connection failed and to try again.
6. **Given** any of these failures, **When** the person clicks "Sign in with Google" again, **Then** sign-in starts
   afresh, and a successful attempt signs them in and clears the message.
7. **Given** the server can't check Google sign-ins right now (503), **When** sign-in finishes, **Then** the page says
   Google sign-in is temporarily unavailable and to try again in a moment, and doesn't say the token was refused.

---

### User Story 3 - Sign out so the next person can use their own account (Priority: P2)

On a shared computer, one editor signs out and another signs in. The second person chooses their own Google account
and starts on the CMS home page.

**Why this priority**: shared machines are common; signing out must not leave the previous account or page behind.

**Independent Test**: sign in with Google as one account, go to a section, sign out, sign in with Google as another
account, and check the Google sign-in was ended and the second person lands on the home page.

**Acceptance Scenarios**:

1. **Given** someone signed in with Google, **When** they sign out, **Then** the CMS session ends and the Google sign-in
   in this tab ends too.
2. **Given** they signed out on a section page, **When** the next person signs in with another Google account,
   **Then** that person starts on the CMS home page, not on the previous person's page (D-1 stays fixed).
3. **Given** the CMS session expired on a page, **When** the same person signs in again with Google, **Then** they
   return to that page; **when** a different account signs in instead, **Then** it starts on the home page (spec 005).
4. **Given** nobody used Google sign-in in this tab (role picker, or no sign-in yet), **When** someone signs out,
   **Then** the Google sign-in code is not downloaded just to sign out.

---

### User Story 4 - Use the Google path with the in-browser mock (Priority: P3)

Developers and testers (the development server and the automated tests) can switch the in-browser mock to the
Firebase provider and walk through Google sign-in, including its failures, without a real Google account.

**Why this priority**: keeps mock mode fully usable for the new screens; it isn't needed by real users.

**Independent Test**: switch the mock to the Firebase provider from the console, reload, and sign in with an allowed
and a not-allowed email.

**Acceptance Scenarios**:

1. **Given** the mock is switched to the Firebase provider, **When** the sign-in page shows, **Then** it offers "Sign in
   with Google", and the setting survives a page reload in the same tab.
2. **Given** the fake Google sign-in returns an email on the mock's allowed-users list, **When** sign-in finishes,
   **Then** that user is signed in with their listed role.
3. **Given** it returns an email that isn't on the list, **When** sign-in finishes, **Then** the "isn't allowed" message
   from User Story 2 shows.
4. **Given** a cancelled, blocked or network failure is queued from the console, **When** sign-in runs, **Then** the
   matching message from User Story 2 shows.
5. **Given** mock mode, **When** the CMS runs, **Then** the real Google sign-in code is never downloaded.

### Edge Cases

- The server's session answer says `firebase` but its Firebase settings are missing, malformed or empty: the answer
  is treated as unexpected (the "server unavailable" screen with Retry, spec 005), not as signed out.
- The server accepts the token but answers that nobody is signed in: an unexpected answer, shown as a retryable
  failure (QA round 1).
- Google returns from the popup but its ID token can't be read: the Google sign-in is ended and a retryable failure
  shows (QA round 1).
- The busy "Signing in…" button keeps keyboard focus, and keeps it after a failure (QA round 1).
- The server switches provider or Firebase project between visits: each sign-in uses the settings from the latest
  session answer.
- Two quick clicks on "Sign in with Google": one sign-in runs.
- Google returns an account without an email: the not-allowed message still shows, without an address.
- The server rate-limits sign-in (429): its "try again in N s" message shows.
- A failure after Google returned a token (refused, not allowed, network): the Google sign-in is ended, so the next try
  starts clean.
- Signing out fails to reach the server: the person stays signed in (as today); the Google sign-in is ended anyway.
- The Google ID token never appears in the app's logs, error messages or browser storage.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The sign-in page MUST choose its method from the server's reported provider on every visit: the role
  picker for `mock`, "Sign in with Google" for `firebase`. No build-time setting decides it.
- **FR-002**: For `firebase`, the CMS MUST sign in with Google using the Firebase project settings from the server's
  session answer (API key, auth domain, project id), MUST use the tenant when the server names one, and MUST always
  show Google's account chooser.
- **FR-003**: After Google returns, the CMS MUST send the Google ID token to the server's session endpoint and treat
  the server's answer as the new session; it MUST then continue to the return page as the existing sign-in does.
- **FR-004**: The CMS MUST show distinct messages for: account not allowed (403, with the email and how to get access),
  token refused (401), sign-in temporarily unavailable (503), window closed, window blocked, network failure, and any
  other server message; every one of them
  leaves "Sign in with Google" usable.
- **FR-005**: A 401 from the sign-in call MUST NOT be treated as an expired session.
- **FR-006**: Signing out MUST end the CMS session and the tab's Google sign-in. It MUST NOT download the Google sign-in
  code when it was never loaded.
- **FR-007**: After a deliberate sign-out, the next sign-in MUST start on the home page (spec 005, D-1); after an
  expiry, only the same account returns to the previous page.
- **FR-008**: The Google ID token MUST NOT be logged, shown, or stored by the app; Google's sign-in state MUST be kept
  in memory for the tab only.
- **FR-009**: The Google sign-in code MUST load only when needed (a Firebase server's sign-in, or signing out after
  using it) and MUST NOT count towards the start-up budget (150 kB gzip). The sign-in page MAY hint the browser to
  download it early.
- **FR-010**: The in-browser mock MUST offer the Firebase provider with a fake Google sign-in (allowed and not-allowed
  accounts, cancelled, blocked and network failures), switchable from the console and remembered for the tab.
- **FR-011**: A session answer with `provider: firebase` and missing or malformed Firebase settings MUST be treated as
  an unexpected answer.
- **FR-012**: No new build-time (`VITE_*`) setting is required; `env.README.md` MUST explain the three deployment
  modes (mock auth, dedicated Firebase project, common Firebase project) and that they are switched on the API.

### Key Entities

- **Session answer**: as today (`authenticated`, `provider`, `user`), with `provider` now `mock` or `firebase`, and for
  `firebase` the Firebase web settings (`apiKey`, `authDomain`, `projectId`, `tenantId` or none).
- **Google account result**: the ID token handed to the server once, and the account's email for messages.
- **Sign-in failure**: one of not allowed, refused, unavailable, cancelled, blocked, network, other; with the email
  when known.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An allowed editor goes from the sign-in page to the page they asked for in one click plus Google's
  account choice.
- **SC-002**: Each of the 7 failure kinds shows its own message, and a retry after it can succeed, in 100% of the
  automated cases.
- **SC-003**: Start-up JavaScript stays within 150 kB gzip, with none of the Google sign-in code in it.
- **SC-004**: The same build signs in against a mock-auth API and a Firebase API (dedicated or common) with no rebuild.
- **SC-005**: Every new screen state passes the automated accessibility check with zero violations.

## Assumptions

- The session is read with `GET /api/me`, as the client and the API's OpenAPI do today (confirmed by the API,
  contract A1). Sign-in and sign-out stay on
  `POST` / `DELETE /api/session`.
- The API answers a successful token sign-in with 200 (the role picker's sign-in keeps 201); both are accepted.
- The allowlist refusal (403) may not name the email; the CMS shows the email Google returned.
- Firebase is used through its modular JavaScript SDK, in a popup (the redirect flow would need persistent storage
  and a return route).
- The role picker, mock mode and the expired-session behaviour (spec 005) are otherwise unchanged.
