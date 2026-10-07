# Feature Specification: HTTP Client for the CMS API

**Feature Branch**: `003-http-client` (stacked on `002-resilience`)

**Created**: 2026-10-02

**Status**: Draft

**Input**: Orchestrator brief (MIGRATION.md §4, decisions D1, D3, D4): "Implement `createHttpApi` against
`cl-cms-express-api/docs/openapi.yaml` (branch `002-cms-api-contract`), with the mapping in
`specs/002-cms-api-contract/contracts/spa-cmsapi-mapping.md`. Adopt REST paths, bare-array collections, `null`
instead of `""`, the `{error:{code,message,details?}}` envelope, PATCH updates, flat `/api/core-slugs`, publishing
`rebuild-requests`/`publish-requests` (202), flat created tokens, `/api/me` with `provider`, mock sign-in
`POST /api/session` and sign-out `DELETE /api/session`. Map onto the existing `CmsApi`; pages must not change unless
the contract forces it. Implement the 39 mapped methods; the 5 that wait for backend spec 003 (`iconUrl`,
`previewInfo`, 3 uploads) stay explicit pending stubs. Include `NetworkError` on a rejected fetch, 401 →
`SessionExpiredError`, malformed 2xx → `ApiError`, `credentials: 'include'`, typed `ImportMetaEnv`, a Vite dev proxy
(`/api`, `/health` → `http://localhost:3000`, configurable), HTTP-mode sign-in with the role picker when the provider
is mock, contract tests against a mocked fetch, an annotated `.env.example` and `env.README.md`."

## Context

Specs 001 and 002 built the CMS single-page app against an in-memory mock behind one data seam (`CmsApi`). The
real server, `cl-cms-express-api`, now publishes the REST contract both projects follow (decision D1).

**Update 2026-10-02 (orchestrator)**: the backend finished its specs 002–004, and the final contract is v0.3.0 on
branch `004-production-hardening` (56 operations). It maps **all 44** `CmsApi` members, so uploads (one multipart
`POST /api/content-items` with an optional `Idempotency-Key`), icons (`GET /api/content-items/{id}/icon`) and previews
(`POST /api/content-items/{id}/previews`, a 30-minute sandboxed capability URL) are implemented too, with no stubs. The
API also rate-limits (429 + `Retry-After`) and tags every response with `X-Request-Id`. This feature
connects the app to it, so staff can run the CMS against a real server, still with the server's own mock data and
mock sign-in (decision D3), through one local address (decision D4).

## Clarifications

### Session 2026-10-02 (autonomous run; defaults chosen by the agent, open to review in the PR)

- Q: With the server in mock sign-in mode, the session reports that Google sign-in isn't configured. Does the sign-in
  screen still show the "Google sign-in is not configured" notice? → A: Yes. The contract maps "configured" to "the
  server uses Google" and the notice is accurate; the role picker appears below it. No page change.
- Q: Where does "Sign in with Google" point while the contract has no Google sign-in endpoint? → A: The button is only
  shown when the server reports Google. Until the contract defines the endpoint (F-LATER-1), it points at a
  placeholder address and the gap is listed as a contract mismatch.
- Q: A manifest's public address is shown synchronously, but the server only reports it inside manifest answers. →
  A: The client remembers each manifest's public address from the last list, read, create or update. Pages always
  read a manifest before showing its address, so the remembered value is there when needed.
- Q: What do the five operations the server doesn't offer yet do? → A: Superseded by contract v0.3.0, which offers
  all five; they are implemented (see User Story 4).
- Q: An upload is retried after its connection dropped. Can it create a duplicate? → A: No. Each upload of a file
  carries an idempotency key, reused when the same file is submitted again after a failure that may not have reached
  the server (no answer, a server error, "still in progress", "too many requests"), so the server replays the first
  result instead. A definite answer (success or refusal) ends the key.
- Q: A preview stays open past its 30 minutes. → A: Each time the preview opens it asks the server for a new one, so
  reopening it always works. An open preview is not refreshed by itself.
- Q: What does a person see when the server rate-limits them? → A: The server's message plus when to try again. Nothing
  retries automatically.
- Q: How is a server-side failure reported? → A: Messages for server errors, rate limits and unexpected answers end
  with the server's request id, so they can be quoted in a bug report.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in against the real server (Priority: P1)

A developer or staff member starts the CMS in server mode. When the server uses mock sign-in, the sign-in screen
offers the three roles, as in mock mode; choosing one signs in on the server and opens the requested section. Signing
out ends the server session. When the server can't be reached, the "Can't reach the CMS server" screen from spec 002
appears.

**Why this priority**: nothing else works without a server session.

**Independent Test**: Against a server double, open the CMS signed out, choose a role, then sign out.

**Acceptance Scenarios**:

1. **Given** the server uses mock sign-in and I'm signed out, **When** I open the CMS, **Then** I see the sign-in screen
   with "Sign in as admin / user / contributor".
2. **Given** that screen, **When** I choose a role, **Then** the server signs me in as that role and I land on the
   section I asked for.
3. **Given** I'm signed in, **When** I press Sign out, **Then** the server session ends and I see the sign-in screen.
4. **Given** the server can't be reached, **When** I open the CMS, **Then** I see "Can't reach the CMS server".
5. **Given** the server uses Google sign-in, **When** I'm signed out, **Then** I see "Sign in with Google" and no role
   picker.

---

### User Story 2 - Every section works against the server (Priority: P1)

Signed in against the server, every section that the server supports today behaves as it does against the mock:
Languages, Inventory (except icons and preview), Manifests, slug reservation on Upload, Publish and the delivery
banner, MCP tokens and User Management. Each action sends the request the contract defines, and the server's answer
is shown the same way the mock's is.

**Why this priority**: it is the point of the feature.

**Independent Test**: For each data operation, check the request the client sends and how it reads the answer and
the server's errors, against a server double.

**Acceptance Scenarios**:

1. **Given** each of the 44 operations the server supports, **When** a section calls it, **Then** the client sends the
   contract's method, address and body, and returns the answer in the shape the sections already use.
2. **Given** the server answers an operation with an error, **When** the section shows it, **Then** the person sees
   the server's message.
3. **Given** my session has ended on the server, **When** any operation reports it, **Then** I return to sign-in with
   the session-expired notice.
4. **Given** the server sends an answer that isn't what the contract says, **When** a section loads it, **Then** the
   section shows an error saying the server sent an unexpected answer, instead of breaking.
5. **Given** I open a manifest, **When** its public address is shown, **Then** it is the address the server reported.

---

### User Story 3 - Configure and run the CMS locally against the API (Priority: P2)

A developer can tell from one example file which settings exist, what each is for, which are required, their
defaults and an example, and from one guide where each value comes from in mock mode, local server mode and
(later) production. In local development, the CMS and the server share one address, so the server's session cookie
works without cross-site setup.

**Why this priority**: the second testing pass (a human against a real local server) depends on it.

**Independent Test**: Follow the guide from a fresh checkout to a signed-in session against a local server.

**Acceptance Scenarios**:

1. **Given** the example settings file, **When** I read it, **Then** every setting the app reads is listed with its
   purpose, whether it's required, its default and an example, plus a warning that these values end up in the
   browser and must never hold a secret.
2. **Given** the guide, **When** I follow the local-server section, **Then** I know which server address to use, how
   requests reach it in development, and which settings to set.
3. **Given** the development server is running in server mode, **When** the CMS calls the API, **Then** the calls go
   through the CMS's own address to the configured server.

---

### User Story 4 - Upload, see icons and preview against the server (Priority: P2)

In server mode, uploading an engine, a core or a language pack (with its icon) stores it on the server; language pack
icons appear in the inventory; and the preview plays the game from the server in its sandbox, with its console.

**Independent Test**: Against a server double, upload each kind, show an item with an icon, and open a preview.

**Acceptance Scenarios**:

1. **Given** server mode, **When** I upload an engine, a core or a language pack, **Then** the server receives the file
   and its details and the CMS reports the stored version.
2. **Given** an upload whose answer never arrived, **When** I submit the same file again, **Then** the server can
   recognise it as the same upload and doesn't store it twice.
3. **Given** a language pack with an icon, **When** the inventory is shown, **Then** the icon is loaded from the server.
4. **Given** a language pack, **When** I open its preview, **Then** the game loads from the address the server gives,
   and its console messages appear.
5. **Given** the server refuses an upload (too large, wrong type, still in progress, too many requests), **When** it
   answers, **Then** I see the server's message, with when to try again if it said.

---

### Edge Cases

- The server answers 204 with no body: treated as success.
- An error answer without the envelope (for example a proxy's HTML page): the message is `HTTP <status>`.
- A success answer that isn't JSON, or is JSON of the wrong shape: an "unexpected answer" error with the status.
- The session check never reports 401; if it does anyway, the person is treated as signed out.
- Unknown values the contract allows (a free-text user type in a manifest entry): kept as they are, shown in the
  entry's user type as "(unknown: <value>)", and sent back unchanged when the manifest is saved, so no save erases
  them. (A page change authorized by the orchestrator under FR-011 after QA: `EntryParts.tsx`, T031.)
- Addresses with special characters (an email in the users address): encoded.
- Two sign-in buttons pressed quickly: each is a separate request; the last answer wins (existing behavior).
- A preview's console bridge reports `[CR-load] script running` and `[CR-load] DOMContentLoaded` for every page:
  neither counts as the game running, so a game that never starts is still reported as hung after 25 s. The game
  counts as Running on `[CR-load] window.load` or on any output of its own. (A deliberate improvement over the POC,
  whose pattern matched "script running"; T041.)

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The server-mode client MUST implement every `CmsApi` operation (44, all mapped by contract v0.3.0), with the
  contract's method, path, query and body, and MUST return results in the existing `CmsApi` shapes.
- **FR-002**: The client MUST send the session cookie on every request (`credentials: 'include'`).
- **FR-003**: A request that gets no answer MUST fail with `NetworkError`, keeping the original failure as its cause.
- **FR-004**: A 401 MUST fail with `SessionExpiredError`, except for the session check, which reports signed out.
- **FR-005**: Any other error answer MUST fail with `ApiError(message, status)`, the message taken from the error
  envelope, else `HTTP <status>`.
- **FR-006**: A success answer that is not the contract's shape MUST fail with `ApiError` saying the server sent an
  unexpected answer. Response JSON is validated, never trusted.
- **FR-007**: In server mode, the sign-in screen MUST offer the role picker when the server reports mock sign-in,
  signing in with `POST /api/session {role}`; sign-out MUST use `DELETE /api/session`.
- **FR-008**: Uploads MUST be sent as one multipart request with an idempotency key that is reused when the same file is
  resubmitted after an uncertain failure; icons MUST load from the server's icon address; previews MUST be requested
  from the server each time the preview opens and checked before they are shown.
- **FR-012**: A rate-limited answer (429) and an in-progress upload (409 with `Retry-After`) MUST say when to try again;
  nothing retries automatically. Messages for server errors, rate limits and unexpected answers MUST end with the
  server's request id.
- **FR-009**: The app's settings MUST be typed, documented in an annotated example file and a guide, and MUST NOT hold
  secrets.
- **FR-010**: The development server MUST forward `/api` and `/health` to a configurable server address (default
  `http://localhost:3000`).
- **FR-011**: No page or component changes, unless the contract forces one or QA asks for one. The changes, all
  authorized by the orchestrator after QA: the manifest entry's user type select shows an unknown stored value
  (`EntryParts.tsx`, T031); the preview keeps its frame after the watchdog, sandboxes it, counts only real start
  milestones as Running and drops messages while there is no frame (`PreviewDialog.tsx` and `previewLog.ts`, T033,
  T035, T041, T042); an upload card ignores presses while its upload runs (`UploadCards.tsx`, T040).

### Key Entities

- **Contract**: `cl-cms-express-api/docs/openapi.yaml` v0.3.0, the one both projects follow.
- **Session answer**: whether someone is signed in, the sign-in provider (mock or Google) and the user.
- **Error envelope**: a code, a message and optional details.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 44 of 44 operations have automated checks of their request and their answer handling.
- **SC-002**: Every error kind (no answer, 401, other errors, malformed success) has an automated check.
- **SC-003**: 0 page or component files change.
- **SC-004**: A developer can go from a fresh checkout to a signed-in session against a local server using only the
  example file and the guide.
- **SC-005**: Lint, type checking, tests and the production build pass; the entry bundle stays within its budget.

## Assumptions

- The contract is taken from the `004-production-hardening` branch of `cl-cms-express-api` (commit `6317388`, v0.3.0);
  later changes there need a follow-up here. (The first pass of this spec used v0.2.0 from `002-cms-api-contract`.)
- Local development uses one address through the development proxy (D4); production layout is decision M1.
- Google sign-in comes later (F-LATER-1); the contract has no endpoint for it yet.
- Out of scope: request timeouts and retries, caching beyond the manifest public address, and the device-facing API.
