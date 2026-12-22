# Feature Specification: The web app says what the next Publish ships: the pinned versions

**Feature Branch**: `148-pinned-versions` (from `origin/develop` at `9434450`)

**Created**: 2026-12-22

**Status**: Ready (clarified)

**Input**: Git Issue #148 in curiouslearning/cl-cms-express-api, "Uploads say a new version goes live on the next
Publish, but Publish ships the pinned version": the web app tells people truthfully what the next Publish will ship,
now that Publish ships each language manifest's pins (API #121). Found in the 2026-12-18 test of `develop`.

**Issue**: #148 in curiouslearning/cl-cms-express-api; the folder number matches it. Web only: the API does not change
(decided by Bernhard on 2026-12-22; the Activity library needs no new API data).

**Requirements touched**: R-18 (the upload's success message), R-19 (Content versions: the version line names the
manifests that pin it), R-21 (the Activity library's versions table), R-53 (a manifest's pins, as Content versions
shows them), R-32 (the mock's Publish ships the pins).

## Scope

The issue's four parts, as they stand on `develop` at `9434450`:

1. **Upload messages** say what really happens: a new version is not pinned, so Publish does not ship it until a
   manifest pins it (US1).
2. **Content versions and the Activity library** stop marking the newest version as what the next Publish ships:
   Content versions names the manifests that pin each version, from the API's `pinnedBy`; the Activity library's
   "Next Publish" chip on the newest version is removed (US2, US3).
3. **A way to move a pin from the web app**: met by Git Issue #123, the Manifests page (`/manifests/<id>`, a version
   select per part, `PinSelect.tsx`), on web `main` and `develop` since 2026-12-18. This branch only points there (the
   upload message names Manifests).
4. **The mock API and the tests follow the manifest rule** (US4, US5).

Out of scope: #150 (among others "Goes live" on Off or Removed apps on the Apps tab, "N lang"), #151, #152 (the API
contract's "newest version, the one the next Publish uses" text is the API repository's); the contract snapshot
`src/test/contract/openapi-schemas.json` (it comes from the API and already has `pinnedBy`); the Activity library's
per-language "Next Publish: Ships it / Doesn't ship it" rows (they come from the API and are right); the API.

## User Scenarios & Testing

### US1: An upload's message says the new version waits for a pin (P1)

Since API #121 a new upload changes no manifest (API spec 121 FR-010): Publish ships each language manifest's pinned
versions, so a new version ships only once a manifest pins it. A pin moves on the Manifests page; a game not yet in a
language's manifest is added there ("available to add") or re-added from the Apps tab's "Removed" list, which pins the
newest ready version of each part (API spec 121 FR-008, spec 124 FR-003).

**Independent Test**: upload an engine, a book and a language pack in the mock; each message says the version is not
shipped until a manifest pins it, and none says it goes live on the next Publish.

**Acceptance Scenarios**:

1. **Given** an editor uploads a new engine version (v2), **When** the upload finishes, **Then** the message reads
   "Engine uploaded (v2). Publish doesn't ship it until a manifest pins it: move the pin to it, or add the game, on
   Manifests."
2. **Given** an upload of core content (a book), **When** it finishes, **Then** the message is the same with "Core
   content uploaded (v<n>)".
3. **Given** a language pack uploaded for English, **When** it finishes, **Then** the message reads "Language pack
   uploaded (v<n>). Publish doesn't ship it until English's manifest pins it: move the pin to it, or add the game, on
   Manifests." (the language's name from the upload's answer, else from the languages list; its code only if neither
   names it, which the page can't reach, as it offers only listed languages).
4. **Given** any upload, **When** it finishes, **Then** no message says the version "goes live" on the next Publish.

### US2: Content versions names the manifests that pin each version (P1)

**Independent Test**: in the mock, English's manifest pins Feed The Monster's English pack v2; Content versions marks
v2 "Pinned by English" and v1 with nothing, and a new upload v3 with nothing.

**Acceptance Scenarios**:

1. **Given** a version the API says English and Swahili pin (`pinnedBy`), **When** Content versions shows, **Then** its
   line has a neutral badge "Pinned by English and Swahili" with the tooltip "The manifests that pin this version:
   English and Swahili", and nothing on the line says it goes live.
2. **Given** a version no manifest pins (`pinnedBy` absent), **When** the page shows, **Then** its line has no badge,
   whatever its version number.
3. **Given** a version pinned by more than three manifests, **When** the page shows, **Then** the badge names the first
   three and "and <n> more" ("Pinned by A, B, C and 2 more"), and its tooltip names every one.
4. **Given** an editor deletes a version, **When** it is gone, **Then** no other line gains a badge (the badges come
   from the API, not from which version is newest).

### US3: The Activity library no longer marks the newest version "Next Publish" (P2)

**Independent Test**: pick an engine with two versions; its versions table shows "v2" and "v1" with no chip.

**Acceptance Scenarios**:

1. **Given** an engine, a book or a language tier with versions, **When** its versions table shows, **Then** no row has
   a "Next Publish" chip; the table is otherwise unchanged.
2. **Given** a language tier, **When** its app shows, **Then** "Next Publish: Ships it" or "Doesn't ship it" is still
   there (from the API).

### US4: The client reads `pinnedBy` (P1)

**Acceptance Scenarios**:

1. **Given** a content item with `pinnedBy: [{ id, name, langCode }]`, **When** the client decodes it, **Then** the
   item carries those manifests in that order.
2. **Given** a content item without `pinnedBy` (the API leaves it out when none pins it, and on an upload's answer),
   **When** it is decoded, **Then** it carries none.
3. **Given** a `pinnedBy` that is not an array of `{ id, name, langCode }` strings, **When** it is decoded, **Then** the
   answer is refused as malformed.

### US5: The mock follows the manifest rule (P2)

**Acceptance Scenarios**:

1. **Given** the mock's content versions, **When** they are listed, **Then** each carries the manifests that pin it
   (`pinnedBy`, in the manifests list's order, absent when none does), the language manifests made first as on any
   manifest read (as the API's start-up step makes them).
2. **Given** an upload, **When** it finishes, **Then** no manifest changes and the new version has no `pinnedBy`.
3. **Given** a Publish in the mock, **When** it runs, **Then** it ships the games of each Active language's language
   manifest that ship (on, no problem), skipping a manifest in Development, with their pinned versions; the versions
   it records as live are those pins, so a newer version no manifest pins is not live after it, and the preview
   follows the same rule.

### Edge Cases

- A manifest pins a version that is gone: Content versions has no line for it (nothing to mark).
- A manifest name is long: the badge wraps with the line; the tooltip has the full text.
- An upload's answer carries no `pinnedBy`: the new version shows no badge until the page reads the list again (a new
  upload is never pinned, FR-010 of API spec 121).
- A contributor sees the same badges (read only).
- Two manifests with one name (the API doesn't keep names unique; for example a study "Pilot" in English and another
  in Swahili): the badge names them alike ("Pinned by English, Pilot and Pilot"), as the "can't be deleted" message
  does (decided by Bernhard on 2026-12-22, review F8).

## Requirements

- **FR-001**: `InventoryItem.pinnedBy` lists the manifests that pin the version (`{ id, name, langCode }`), decoded
  from the API's `ContentItem.pinnedBy`; absent reads as none; anything else is malformed.
- **FR-002**: The upload messages of US1 replace "It goes live on the next Publish." for engines, core content and
  language packs.
- **FR-003**: A version line shows "Pinned by <names>" when `pinnedBy` is not empty (US2), as a neutral badge (pinned is
  not shipped: a manifest in Development, an inactive language or a game switched off does not ship), and nothing
  otherwise. The newest-version mark and `model/newestVersions.ts` are removed.
- **FR-004**: The Activity library's versions table has no "Next Publish" chip.
- **FR-005**: The mock's content items carry `pinnedBy` from its manifests (US5.1, US5.2).
- **FR-006**: The mock's Publish and preview follow US5.3.
- **FR-007**: Code comments and the living documents no longer say the newest version goes live on the next Publish.

## Clarifications

### Session 2026-12-22 (answered by the agent from the issue, the brief, the living documents and API `develop` `a983467`)

- Q: Is part 3 (move a pin from the web app) built here? → No. Git Issue #123's Manifests page does it (a version select
  per part on `/manifests/<id>`), on `main` and `develop` since 2026-12-18. The upload message names Manifests.
- Q: What happens to a language pack uploaded for a game that is not in the language's manifest? → Read on API
  `develop` (spec 121 FR-010, spec 124 FR-003, FR-006): the game is listed on the Apps tab under "Removed" and on
  Manifests as "available to add", and ships only once it is added (Manifests' "Add game", or switching it on from the
  Apps tab), pinned to the newest ready version of each part. The issue's "lands under Removed" still holds after #124.
- Q: Does "App users get this version until the next Publish…" (delete a live version) state the old rule? → No: the
  live revision still uses the version, and the next Publish ships the pins, which cannot be this version (a pinned
  version cannot be deleted at all). Unchanged.
- Q: Does anything else use `newestVersionIds`? → No: `model/newestVersions.ts` and its spec are removed (FR-003).
- Q: `pinnedBy` optional or required in the type? → Required, empty when none pins the version: the client's `object`
  decoder writes every key it lists, and an empty list reads the same as "absent" without a check for `undefined` at
  each use.
- Q: The upload page's acceptance criterion "mentions neither a manifest nor the development channel" (UISPEC S26 AC5)?
  → It was written for spec 044 (the old curated manifests and channels). It is reworded to the old model's manifests
  and channels; the new message names the language manifests on purpose.
- Q: Which code comments state the old rule? → `UploadCards.tsx` (`uploadedMessage`), `ItemLine.tsx`,
  `InventoryPage.tsx`, `VersionsTable.tsx`, `types.ts` (`TierSummary`), `mock/revisions.ts` (`newestOfEachSlot`).

### Decisions (Bernhard, 2026-12-22)

- Content versions badge: "Pinned by <manifest names>" on each version a manifest pins, from the API's `pinnedBy`;
  nothing on versions no manifest pins. It doesn't claim the version ships.
- Activity library chip: removed. The language rows already say whether the next Publish ships the app. No new API
  data.
- Stamp: at merge, the team default.
- Upload message: one sentence for both cases, no extra request (the upload's answer doesn't say whether the game is
  in the language's manifest; the other option was to read the manifest after the upload and name the one route that
  applies): "Language pack uploaded (v3). Publish doesn't ship it until English's manifest pins it: move the pin to it,
  or add the game, on Manifests."; engines and books the same sentence without the language (US1).
- Many pins: the first three names, then "and <n> more"; the full list in the tooltip (US2.3; the other option was
  every name).
- The mock's Publish: ships what the real API ships, each language manifest's games that ship with their pinned
  versions; preview, history and "this version is live" on delete follow the pins (US5.3; the issue's part 4; the
  other options were only the live versions, or no change).
- Two manifests with one name (review F8): names only, as the "can't be deleted, pinned by …" message shows them; the
  case is written into the spec and UISPEC, with no code (the other option was to add the language to manifests that
  aren't a language's own, "Pilot (sw)").

### Analyze (2026-12-22)

- Coverage: FR-001 → T001; FR-002 → T005; FR-003 → T003; FR-004 → T004; FR-005 → T002; FR-006 → T006; FR-007 → T003
  to T011. Every acceptance scenario has a task and a spec file (tasks.md).
- Contradictions with the living documents, changed by the document tasks: UISPEC S20 (the version line, AC2), S26
  (the message, AC5), S34 (the versions table, AC2); DEVSPEC 16, 17, 17.1, 26 and 27; PRD R-53's row (Content
  versions shows the pins); TESTSPEC 13, 14, 22, 22.1, 24 and 32 (the counts, checks and
  requirement coverage; section 9 needs no change).
- No product decision is made here beyond Bernhard's above.
