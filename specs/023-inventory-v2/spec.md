# Feature Specification: Inventory for Manifest v2 (hide promote/demote and Manifests, cacheable toggle, delete version)

**Feature Branch**: `claude/clt-215-inventory-v2-185098` (from `main`, `3fd5b67`)

**Created**: 2026-11-30

**Status**: Draft

**Jira**: [CLT-215](https://curiouslearning.atlassian.net/browse/CLT-215) ("[CMS] Manifest v2 · CMS app · Inventory for
v2: hide promote/demote and Manifests, add cacheable toggle and delete version", epic CLT-198, draft id T14). Blocked by
CLT-206 (engine `cacheable`, merged, API PR #20) and CLT-213 (delete one version, merged, API PR #25). Followed by
CLT-221 (T22), which deletes the hidden code.

**Roadmap**: Manifest v2 cut-over (epic CLT-198), phase P2 of the ticket set.

**Input**: CLT-215's acceptance criteria (AC1 to AC6) and Miguel's audit comment of 2026-11-20 (adds the Users page's
"Auto-add manifest" control to the scope), and the API contract on the API's `main` (`5f5c811`):
[contracts/editor-api.md](contracts/editor-api.md).

## Scope

In this repository, front end only:

- **Navigation**: the Manifests menu entry is hidden, and `/manifests`, `/manifests/new` and `/manifests/:id` send the
  person to the languages list. The Users page's "Auto-add manifest" column is hidden.
- **Content versions** (`/inventory`): no promote/demote and no development/production badge. The newest version of
  each pack slot is marked "goes live on next Publish". Each engine has a "Can be played offline" switch next to the
  orientation control (editors). Each version has "Delete this version" (editors) with a confirmation, and a second
  "Delete anyway" step when the live revision uses it.
- **Upload content** (`/upload`): no mention of manifests or of the development channel.
- The API client (`CmsApi`, HTTP client, mock) gains `Engine.cacheable`, `content.setCacheable` and
  `content.deleteVersion`.

Out of scope (each with its reason):

- **Deleting** the Manifests pages, `ChannelButton`, `useChannelActions`, the manifests/promotion API client and their
  mocks: CLT-221 (T22), per the ticket's TL decision "hide now, delete later". They stay in the code, unreachable.
- **Other pages' wording** about manifests or promote/demote (the Languages page's delete note, the MCP tokens page's
  permission labels): not named by the ticket; listed as a follow-up for CLT-221.
- **The CMS/PUBLIC delivery banner** on other pages: CLT-221.
- **Any API change**: none needed.

## Ticket requirements mapping

| Ticket AC | Requirement | Story |
| --- | --- | --- |
| AC1 Manifests menu hidden, `/manifests*` redirect to the languages list | FR-001, FR-002 | US1 |
| Audit comment: hide the Users page's "Auto-add manifest" control | FR-003 | US1 |
| AC2 no promote/demote, no development/production column; newest version marked "goes live on next Publish" | FR-004, FR-005, FR-006 | US2 |
| AC3 "Can be played offline" (`cacheable`) toggle next to orientation; editors only | FR-007 to FR-010 | US3 |
| AC4 "Delete this version" with confirm; live refusal explained with "Delete anyway" (force) and "publish again" | FR-011 to FR-016 | US4 |
| AC5 the upload page no longer mentions auto-adding to a manifest | FR-017 | US5 |
| AC6 component tests for each change; quality gates pass | every FR; `npm run verify` | all |

## Clarifications

### Session 2026-11-30

Settled by the ticket, the audit comment and the contract (not reopened): which controls are hidden, the endpoints and
their answers (`PATCH /api/engines/:slug` with `{ cacheable }`, `DELETE /api/content-items/:id[?force=true]` answering
204, or 200 with a "publish again" message after a forced delete of a live version, or 409 `VERSION_IS_LIVE` with
`details.liveRevision`), and that the hidden code stays until CLT-221. Decisions taken here, each derivable from those
sources:

- D1 (AC2 "newest version"): the newest version of a **pack slot** is the one `pickLiveVersion` would choose (API spec
  029): the highest version number, and on equal numbers the greater item id. A slot is the engine runtime of an
  engine, the core pack of a book, or the language pack of an engine (and book) in one language. The mark is shown on
  that version only; it is shown whether or not that version is already live (the API's "live revision" does not list
  its items to the inventory, and the ticket asks for this wording).
- D2 (AC3, contributors): contributors see the engine's offline setting as a read-only tag ("Can be played offline" or
  "Online only"), the same way they see orientation as a tag. Only editors get the switch.
- D3 (AC3, `cacheable` missing from an engine answer): treated as `true`, the API's default (CLT-206 decision), so an
  API older than CLT-206 still loads the page.
- D4 (AC4, wording): the first confirmation names the version ("Delete Swahili v2?") and says that it cannot be
  undone. On 409 `VERSION_IS_LIVE` a second dialog shows the server's explanation, says that a new Publish is needed
  after deleting, and offers "Delete anyway" (sends `force=true`). After a forced delete the page shows the server's
  message ("… Publish again …") as a toast (amended in T007: the app's toasts have no lasting variant); after a plain delete, "Version deleted". In both cases the version
  leaves the list in place, so the newest-version mark moves to the next version, and keyboard focus goes to the
  version's list, or to its book's or engine's summary when the list is gone (amended by T013: re-reading the list
  re-mounted the tree, closing books and dropping focus).
- D5 (AC4, which versions): every version of every kind (engine runtime, core pack, language pack) gets the action; the
  API deletes any content item.
- D6 (AC5): the upload page has no manifest wording today (checked); its three "uploaded (development)" toasts name the
  old channel, so they become "… uploaded (vN). It goes live on the next Publish." A test pins that no text on the
  upload page mentions "manifest" or "development".
- D7 (AC1): the redirect target is `/languages`, replacing the history entry (as the old Graphemes/Words links do).
- D8 (audit comment): the Users page stops loading the manifests list it only used for the hidden column.

`/speckit-clarify` (2026-11-30) found no critical ambiguity left to ask: D1 to D8 follow from the ticket, the comment
and the contract.

## User Scenarios & Testing

### User Story 1 - No Manifests in the navigation (Priority: P1)

An editor on prod no longer sees the Manifests section, which does nothing in the v2 model.

**Independent Test**: sign in as each role; the sidebar has no "Manifests" link; open `/manifests` or
`/manifests/mf-hindi-pilot`; the Languages page shows and the URL is `/languages`. As admin, the Users page has no
"Auto-add manifest" column.

**Acceptance Scenarios**:

1. **Given** any signed-in role, **When** the sidebar renders, **Then** it has no "Manifests" link and the Release
   group still has "Publish".
2. **Given** a signed-in person, **When** they open `/manifests`, `/manifests/new` or `/manifests/<id>`, **Then** they
   land on `/languages` and Back does not return to the manifests URL.
3. **Given** an admin on the Users page, **When** it renders, **Then** there is no "Auto-add manifest" column or
   control, and no manifests request is made.

### User Story 2 - Versions without channels (Priority: P1)

The Content versions page shows versions without development/production and says which one the next Publish uses.

**Independent Test**: open `/inventory` as an editor; no promote/demote button and no "development"/"production" text;
in a slot with several versions the highest one carries "goes live on next Publish", the others do not.

**Acceptance Scenarios**:

1. **Given** an editor, **When** the page loads, **Then** no version line has a promote or demote control and no
   "development" or "production" badge.
2. **Given** a slot with versions 1 and 2, **When** the page loads, **Then** v2 is marked "goes live on next Publish"
   and v1 is not.
3. **Given** a slot with one version, **Then** that version is marked.
4. **Given** two versions with the same number in a slot, **Then** only the one with the greater id is marked.

### User Story 3 - Offline switch per engine (Priority: P1)

An editor sets whether an engine's games can be played offline.

**Independent Test**: as an editor, the switch "Can be played offline" for an engine is next to its orientation; turn
it off; the engine is saved with `cacheable: false` and a toast confirms. As a contributor, a tag shows the setting.

**Acceptance Scenarios**:

1. **Given** an editor, **When** the page loads, **Then** each engine shows a switch named "Can be played offline for
   <engine>" next to the orientation control, on when `cacheable` is true.
2. **Given** an editor turns it off, **Then** `PATCH /api/engines/<slug>` is sent with `{ "cacheable": false }`, the
   switch shows the saved value and a toast says "<engine> can no longer be played offline" (or "… can now be played
   offline").
3. **Given** the save fails, **Then** the switch shows the old value and an error toast says why.
4. **Given** a contributor, **Then** there is no switch, only a tag "Can be played offline" or "Online only".

### User Story 4 - Delete a bad version (Priority: P1)

An editor deletes one version, including one the live revision still uses.

**Independent Test**: as an editor, "Delete this version" on a version that is not live, confirm: the version is gone.
On a live version: the second dialog explains, "Delete anyway" deletes it and says to publish again.

**Acceptance Scenarios**:

1. **Given** an editor, **Then** each version line has a "Delete this version" button named with the version (e.g.
   "Delete this version, Swahili v2", amended by T012); contributors have none.
2. **Given** the editor confirms the delete of a version the live revision does not use, **Then**
   `DELETE /api/content-items/<id>` is sent, a toast says "Version deleted", and the list no longer has it.
3. **Given** the editor cancels the confirmation, **Then** nothing is sent.
4. **Given** the API answers 409 `VERSION_IS_LIVE`, **Then** a second dialog shows the server's explanation, says a new
   Publish is needed after deleting, and offers "Delete anyway" and "Cancel".
5. **Given** the editor chooses "Delete anyway", **Then** `DELETE /api/content-items/<id>?force=true` is sent, the
   version is gone from the list, and the server's "Publish again" message is shown.
6. **Given** the editor cancels the second dialog, **Then** nothing more is sent and the version stays.
7. **Given** any other failure, **Then** an error toast shows the message and the version stays.
8. **Given** the newest version of a slot is deleted, **Then** the next newest is marked "goes live on next Publish".

### User Story 5 - Upload page without the old channel (Priority: P2)

**Acceptance Scenarios**:

1. **Given** the upload page, **Then** no text mentions a manifest or the development channel.
2. **Given** a successful upload, **Then** the toast says "<Engine|Core content|Language pack> uploaded (vN). It goes
   live on the next Publish."

### Edge Cases

- An engine with no content items still shows its orientation and offline controls (they belong to the engine).
- A double click on "Delete anyway" or on the switch while a save runs does not send twice (the control is busy).
- `cacheable` missing from an engine answer counts as `true` (D3).
- A 409 that is not `VERSION_IS_LIVE` is an ordinary failure (US4 scenario 7).

## Requirements

### Functional Requirements

- **FR-001**: The navigation MUST NOT list Manifests for any role.
- **FR-002**: `/manifests`, `/manifests/new` and `/manifests/:id` MUST redirect to `/languages`, replacing the history
  entry.
- **FR-003**: The Users page MUST NOT show the "Auto-add manifest" column and MUST NOT request the manifests list.
- **FR-004**: The Content versions page MUST NOT show promote/demote controls.
- **FR-005**: The Content versions page MUST NOT show a version's development/production channel.
- **FR-006**: The page MUST mark the newest version of each slot (D1) "goes live on next Publish", and only that one.
- **FR-007**: `Engine` MUST carry `cacheable` (decoded, `true` when absent).
- **FR-008**: Editors MUST get a "Can be played offline" switch per engine next to the orientation control.
- **FR-009**: Changing it MUST send `PATCH /api/engines/:slug` with only `{ cacheable }`, show the saved value and a
  toast, and on failure keep the old value with an error toast.
- **FR-010**: Contributors MUST see the setting as a read-only tag.
- **FR-011**: Editors MUST get "Delete this version" on each version line; contributors MUST NOT.
- **FR-012**: The delete MUST ask for confirmation and send nothing when cancelled.
- **FR-013**: A confirmed delete MUST send `DELETE /api/content-items/:id` without `force`.
- **FR-014**: On 409 `VERSION_IS_LIVE` the page MUST explain (server message), say a new Publish is needed, and offer
  "Delete anyway", which sends `?force=true`.
- **FR-015**: After a delete the page MUST drop the version from the list in place, keep keyboard focus nearby (T013), and report the outcome: "Version deleted", or the
  server's "Publish again" message after a forced delete of a live version.
- **FR-016**: Any other failure MUST show its message and leave the list as it was.
- **FR-017**: The upload page MUST NOT mention manifests or the development channel (D6).
- **FR-018**: The mock API MUST answer `setCacheable` and `deleteVersion` as the contract does, including 403 for
  contributors and 409 `VERSION_IS_LIVE` for a version of the live revision.

### Key Entities

- **Engine**: adds `cacheable: boolean`.
- **Pack slot**: engine runtime of an engine; core pack of (engine, book); language pack of (engine, book or none,
  language). Its newest version goes live on the next Publish.
- **Delete result**: either plain (204) or "publish again" (200, with the server's message).

## Success Criteria

### Measurable Outcomes

- **SC-001**: No role can reach a Manifests page through the UI or a URL.
- **SC-002**: The Content versions page has zero promote/demote controls and zero channel badges.
- **SC-003**: An editor can change an engine's offline setting in one click and delete a bad version in at most three
  (delete, confirm, delete anyway).
- **SC-004**: Every acceptance scenario above maps to an automated test; `npm run verify` passes; the start-up bundle
  stays within 150 kB gzip.

## Assumptions

- The API on test has CLT-206 and CLT-213 (merged on its `main`, `5f5c811`).
- Inventory items keep their `status` field in the API answer; the page ignores it (removed with CLT-221/CLT-223).
