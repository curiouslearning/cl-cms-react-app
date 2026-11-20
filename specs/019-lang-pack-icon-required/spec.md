# Feature Specification: Language pack upload requires the app icon

**Feature Branch**: `feature/019-lang-pack-icon-required` (from `main`)

**Created**: 2026-11-19

**Status**: Approved by Miguel 2026-11-19 (after review fixes from tech lead, architect and PM/analyst)

**Jira**: [CLT-238](https://curiouslearning.atlassian.net/browse/CLT-238) ("[CMS] CMS app · Language pack upload: make
the app icon required", epic [CLT-198](https://curiouslearning.atlassian.net/browse/CLT-198) "CMS manifests and release")

**Input**: CLT-238. The API side is done: [CLT-206](https://curiouslearning.atlassian.net/browse/CLT-206)
(cl-cms-express-api PR #20, merged to `main` as `0e3f984`) refuses a language pack upload without an icon. The reason
(express-api spec 029, Q6, accepted 2026-11-19): the newest language pack version wins, and an app without an icon is
not published, so a new pack version without an icon would silently hide a live app. The CMS upload form still says
the icon is optional.

## Scope

In this repository, front end only:

- The **language pack upload card** on the Upload page treats the app icon as required: its title and label say so, a
  hint under the field says why, and the form refuses to send an upload without an icon or with an icon over the
  server's 2 MB limit.
- The **upload client** of the shared API layer requires an icon for every language pack upload, so no code path can
  send one without it.
- Older spec documents that describe the icon as optional get a short note that points here.

Out of scope: any API change (including the server's developer-facing wording, see Known limitations); engine and core
uploads (they have no icon and stay as they are); how existing items without an icon are shown in Inventory
(unchanged, they keep the play glyph); checking the icon's content (PNG signature) in the browser, which the API
already does; the mock's auto-add to "all-development" (a pre-existing mock/API mismatch, see plan "Follow-ups").

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An editor cannot upload a language pack without its icon (Priority: P1)

An editor (or contributor) uploading a new language pack version is told, before anything is sent, that the app icon
is required and why. This keeps a live app from disappearing because its newest pack has no icon, and saves the editor
from waiting for a large ZIP (up to 200 MB) to stream to the server only to be refused.

**Why this priority**: this is the whole ticket. Without it the form invites an upload the server now always refuses.

**Independent Test**: on the Upload page, fill the language pack card with an engine, a language and a ZIP but no icon,
press "Upload language pack", and see the message; nothing is uploaded. Add an icon and the upload succeeds.

**Acceptance Scenarios**:

1. **Given** the Upload page, **When** I look at the language pack card, **Then** its title is "Upload language pack
   (ZIP + app icon)", the icon field is labelled "App icon (PNG)" with no "(optional)", and under it I read "Needed for
   every new version. Without it, the app is hidden from learners.", announced as the field's description (AC1).
2. **Given** a language pack card with an engine, a language and a ZIP but no icon, **When** I press
   "Upload language pack", **Then** I see "Choose an app icon (PNG). Every new version needs one.", and no upload
   request is sent (AC2).
3. **Given** a language pack card with an engine, a language, a ZIP and an icon over 2 MB, **When** I press
   "Upload language pack", **Then** I see "The app icon must be 2 MB or smaller.", and no upload request is sent.
4. **Given** a language pack card with an engine, a language, a ZIP and an icon PNG of 2 MB or less, **When** I press
   "Upload language pack", **Then** the upload goes through as before: the icon is sent with the pack, I see
   "Language pack uploaded (development)", the form clears its files and notes, and the new version shows its icon as
   its thumbnail in Inventory (AC3).
5. **Given** a language pack card with an icon, **When** the server still refuses the upload because of the icon (for
   example 400 "The icon is not a PNG image" for a non-PNG file forced past the picker), **Then** I see the server's
   message (AC5).

---

### User Story 2 - The upload client cannot send a language pack without an icon (Priority: P2)

A developer calling the shared upload client for a language pack must pass an icon file; leaving it out (or passing
"no icon") does not compile. The request always carries the icon as the `icon` field.

**Why this priority**: it backs User Story 1 for every caller, present and future, but an editor never sees it
directly.

**Independent Test**: the upload client's tests send a language pack with an icon and find it in the request; the type
check fails for an upload without one.

**Acceptance Scenarios**:

1. **Given** the upload client, **When** a language pack upload is described without an icon, **Then** the type check
   rejects it (AC4).
2. **Given** a language pack upload with an icon, for a core-level engine, **When** it is sent, **Then** the request
   carries the book slug and the icon as the `icon` field (AC4; replaces the case "no icon when there is none").
3. **Given** a language pack upload that failed without a definite answer, **When** it is retried with a different
   icon, **Then** it gets a new idempotency key, and going back to the first icon reuses the first key (the existing
   key rules, now without a "no icon" variant; reasoning in research R4).

### Edge Cases

- **New version of a pack that already has an icon**: the editor must attach the icon again. The server does not copy
  it from the earlier version, so the form asks for it like for a first upload; the hint ("Needed for every new
  version") says so up front.
- **Several things missing**: the checks run in the card's existing order, ZIP first, then language, then icon
  (presence, then size), and only the first problem is reported, as the card does today.
- **Icon exactly 2 MB**: accepted (the limit is "2 MB or smaller", 2 × 1024 × 1024 bytes, the same as the server).
- **Core-level engine without a core**: the core is still checked by the server (unchanged), so the editor sees the
  server's core message once the ZIP, language and a valid icon are filled in.
- **Wrong file type picked as icon**: the picker suggests PNG only (unchanged), but that is only a hint; if another
  file is forced through, the server refuses it ("The icon is not a PNG image") and the editor sees that message.
- **Files kept after a refused upload**: after a refused upload the form keeps its files (unchanged), so the editor can
  fix the cause and press again without picking the files again.
- **Existing language packs without an icon**: still listed and shown as today; this feature only affects new uploads.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The language pack card MUST be titled "Upload language pack (ZIP + app icon)", MUST label the icon field
  "App icon (PNG)" without "(optional)", and MUST show under the field the hint "Needed for every new version. Without
  it, the app is hidden from learners.", linked to the field as its description (AC1).
- **FR-002**: Pressing "Upload language pack" without an icon file MUST show the error "Choose an app icon (PNG). Every
  new version needs one." in the same way the card reports a missing ZIP or language, and MUST NOT send any upload
  request (AC2).
- **FR-003**: Pressing "Upload language pack" with an icon larger than 2 MB (2 × 1024 × 1024 bytes) MUST show the error
  "The app icon must be 2 MB or smaller." the same way, and MUST NOT send any upload request.
- **FR-004**: With a ZIP, a language and a valid icon, the card MUST upload exactly as before, with the icon: same
  fields, same success message, same reset of files and notes (AC3).
- **FR-005**: A language pack upload described to the shared upload client MUST include an icon file; the client's
  type MUST NOT accept a missing icon, and every language pack request MUST carry it as the `icon` form field (AC4).
- **FR-006**: When the server refuses an upload (for example 400 "The icon is not a PNG image"), the card MUST show the
  server's message, as it does for every other refusal (AC5).
- **FR-007**: Engine and core uploads MUST stay unchanged (no icon field, no new check).
- **FR-008**: The older spec documents that call the language pack icon optional (spec 001 User Story 5 and
  `contracts/cms-api.md`, spec 003 research R10 and `contracts/http-mapping.md`) MUST carry a short note pointing to
  this spec.

### Key Entities

- **Language pack upload**: engine, language, optional core (core-level engines only), version notes, the ZIP file
  and, from now on, a required app icon (PNG, at most 2 MB).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of language pack upload attempts without an icon, or with an icon over 2 MB, are stopped in the
  form, with no upload sent.
- **SC-002**: An editor who forgets the icon learns what is missing, and why, within one press of the upload button,
  without waiting for the ZIP to be sent.
- **SC-003**: A language pack upload with a valid icon succeeds in the same steps as before (no extra step).
- **SC-004**: No new language pack version without an icon can be created from the CMS.

## Known limitations

- The server's own message for a missing icon ("A language pack needs its icon. Attach a PNG as the "icon" field.") is
  written for developers (it names the form field). The CMS form never triggers it, so editors only meet it if another
  client sends a pack without an icon. Rewording it is a possible API follow-up, out of scope here.
- The server's message for an oversized icon is also technical (`"icon" is larger than 2097152 bytes`, 413); the form's
  own size check (FR-003) keeps editors from seeing it.

## Assumptions

- The API contract is the one merged in CLT-206 (see [plan.md](plan.md), "Verified API contract").
- **Wording accepted by Miguel on 2026-11-19** (with the 2 MB form check, FR-003, and the older-spec notes, FR-008): title "Upload language pack (ZIP + app icon)", label
  "App icon (PNG)", hint "Needed for every new version. Without it, the app is hidden from learners.", missing-icon
  error "Choose an app icon (PNG). Every new version needs one.", size error "The app icon must be 2 MB or smaller."
- The form checks presence and size only; whether the file is a valid PNG is left to the server, as it is today.
- The in-memory mock API follows the new type (every language pack it receives has an icon).
