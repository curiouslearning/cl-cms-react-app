# Feature Specification: Schema read from an uploaded game (web)

**Feature Branch**: `119-schema-from-upload-web` (from `origin/develop` at `3fa9965`)

**Created**: 2026-12-21

**Status**: Ready (clarified and analyzed by the agent; answers recorded below)

**Input**: GitHub issue #119 in curiouslearning/cl-cms-express-api ("F9 · Read the schema from an uploaded game",
parent #53), its decision of 19 Dec 2026 ("The upload stores the schema it reads as a proposal. An admin saves it; no
upload saves a schema directly."), and its API part (branch `119-schema-from-upload`, not merged yet: its
`docs/openapi.yaml` and `specs/119-schema-from-upload/spec.md`). This folder is the web part.

**Issue**: #119 in curiouslearning/cl-cms-express-api; the folder number matches it (`specs/119-…` is free here).
Roadmap: CMS Product Features, Stage 2, **F9** (read the schema from an uploaded game).

**Release**: the web part reads only fields and routes the API part adds. Against an API without them the upload's
answer has no `schema` (read as none) and the proposal read answers 404 (read as no proposal), so the web part can be
released before or with the API part.

**Requirements touched**: **R-23** (schema versions: a schema proposed by an upload is opened in the builder, saved
by an admin, or dismissed), **R-18** (an engine upload says what became of the ZIP's schema file).

## How it works, from the API (read only here)

- An engine upload's answer carries `schema`: `{outcome:'none'}`, `{outcome:'proposed', appId}`,
  `{outcome:'unchanged', appId, revision}`, `{outcome:'unlinked'}`, `{outcome:'invalid'|'error', message}`; `null` for
  book and language packs. The upload never fails because of it.
- `GET /api/apps/{id}/schema/proposal` (any signed-in role): an import result (`definition`, the check, `source`
  `import-upload`, `sourceUrl` null) plus `appId`, `contentItemId`, `engineSlug`, `uploadedBy`, `createdAt`; 404 when
  the app has none (or the app is unknown).
- `DELETE /api/apps/{id}/schema/proposal` (admins): 204; 404 when there is none.
- Saving is the existing `POST /api/apps/{id}/schema/versions` with `importedFrom: {source:'import-upload'}`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The upload says what became of the schema file (Priority: P1)

Whoever uploads an engine ZIP sees, under the engine card, what the CMS did with a `content-schema.json` in it.

**Independent Test**: on the HTTP client with the answer `{outcome:'proposed', appId:'ftm'}` the engine card shows the
note with a link to the app's schema builder.

**Acceptance Scenarios**:

1. **Given** `proposed`, **Then** a note says "The ZIP's content-schema.json was kept as a proposed schema for its
   app. It isn't saved until an admin saves it as a version." with a link "Open the proposal" to `/apps/<id>/schema`.
2. **Given** `unchanged`, **Then** a note says it matches revision <n> of its app's schema, so nothing was kept, with
   a link "Schema versions" to `/apps/<id>/schema/versions`.
3. **Given** `unlinked`, **Then** a note says no schema app is linked to this engine, so it was not kept; link the
   engine to an app first.
4. **Given** `invalid` or `error`, **Then** an alert says it was not used (or could not be kept) with the message.
5. **Given** `none` or no `schema`, **Then** nothing is said. The note stays until the next upload, beside the
   requirements note.

### User Story 2 - An admin opens, saves or dismisses the proposal (Priority: P1)

On the schema builder of an app with a proposal, an admin sees where it came from and opens it in the builder, where
it is checked and saved like an import; or dismisses it.

**Independent Test**: on the mock, open `/apps/<ftm>/schema` as an admin: a note "A game upload proposed a schema"
shows; "Open the proposal" loads it; "Save version" saves it and the note is gone.

**Acceptance Scenarios**:

1. **Given** a proposal, **When** the builder opens, **Then** a note names the version, the uploader and the date,
   with "Open the proposal" and "Dismiss".
2. **When** "Open the proposal" is chosen, **Then** its definition replaces the tree (asking first over unsaved
   edits, as an import does), its version is kept, its import notes show, and "Opened the proposal from the game
   upload. Review it, then save a version." shows.
3. **When** that tree is saved, **Then** the save sends `importedFrom: {source:'import-upload'}`, and the proposal is
   then dismissed (the note goes). A failed dismissal says so and leaves the note.
4. **When** "Dismiss" is chosen and confirmed ("Dismiss the proposed schema?"), **Then** it is dismissed; cancel sends
   nothing. A refusal shows the reason.
5. **Given** no proposal (404), **Then** no note shows; a failed proposal read does not stop the builder.

### User Story 3 - The mock answers as the API (Priority: P2)

1. The mock's engine upload answers `schema: {outcome:'none'}` (it does not open ZIPs, as for requirements); book and
   language packs `null`.
2. The mock keeps proposals per app: read by any signed-in role (404 when none), dismissed by admins (404 when none),
   deleted with the app; seeded with one proposal for Feed The Monster so the screen can be seen.

### Edge Cases

- The proposal's check at the read may have errors (the latest version changed after the upload): the builder shows
  them like an import's, and saving waits for a clean check.
- A save that answers "nothing changed" (equal to the latest) also dismisses the proposal.
- Contributors and users never reach the builder (admin route); they see the upload note and the app page's read-only
  note.

## Requirements *(mandatory)*

- **FR-001** Decode `UploadResult.schema` (absent → `null`) into `SchemaUploadNotice`; unknown outcomes are refused by
  the decoder like the requirements notice.
- **FR-002** `SchemasApi.proposal(appId)` → `SchemaProposal | null` (404 → null); `SchemasApi.dismissProposal(appId)`.
- **FR-003** Upload engine card shows the schema note (US1).
- **FR-004** Builder note, open, save-then-dismiss, dismiss (US2).
- **FR-006** The app page's read-only proposal note, for every role; the builder link for admins (review).
- **FR-005** Mock as in US3; the contract snapshot refreshed from the API branch; fixtures for the new schemas.

## Success Criteria *(mandatory)*

- **SC-001** Every outcome of US1 has its wording tested once in `uploadRules.spec.ts`.
- **SC-002** US2's flows are tested on the builder page spec with an axe check of the note.
- **SC-003** Lint, typecheck, touched folders' specs and the five whole-tree specs pass at each commit.

## Clarifications

### Session 2026-12-21 (answered by the agent)

- Q: Where does the proposal show? → A: on the schema builder (`/apps/:id/schema`), the admin's screen for importing
  and saving; the versions page is unchanged.
- Q: Is a proposal saved directly from a note? → A: No. It opens in the builder like an import, so it is checked and
  reviewed before an admin saves it (issue decision: an admin saves it).
- Q: When is the proposal dismissed? → A: after a successful save of the tree opened from it (including "nothing
  changed"), or by "Dismiss". Editing after opening keeps the link to the proposal.
- Q: 404 from the proposal read: unknown app or no proposal? → A: both read as "no proposal"; the page's app read
  already reports an unknown app.
- Q: Does the mock read `content-schema.json` from the ZIP? → A: No (the mock opens no ZIP; same as requirements);
  a seeded proposal shows the screen.
- Q (review): Is the proposed schema shown on the app page, as the issue asks? → A: Yes, as a short read-only note for
  every role that can open the page (version, engine, uploader and time), with the link to the builder for admins
  only. The builder remains where a proposal is opened and saved; nothing is edited on the app page.
- Analyze: no contradiction found with the API spec; PRD here points to the API PRD (unchanged). UISPEC S16 and the
  upload section, DEVSPEC 16 and 20.2 and 27, TESTSPEC change.

## Assumptions

- The API part lands with the routes and fields named above (its `docs/openapi.yaml`).
