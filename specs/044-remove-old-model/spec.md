# Feature Specification: Remove the old Manifests and promote/demote code from the web app

**Feature Branch**: `issue-44` (stacked on `issue-47`, the Users page's user ids and deactivation)

**Created**: 2026-12-11

**Status**: Ready (clarified by the agent from the issue and the living documents; see Clarifications)

**Input**: Git Issue #44 "Remove the old Manifests and promote/demote code from the web app": the web app only contains
the v2 publish model; nothing from the old manifests, channels or delivery flow is left. Decided 11 Dec 2026 (George):
this goes ahead before cutover; the pages are already hidden and rollback relies on the old system, not this code.

**Issue**: #44 in curiouslearning/cl-cms-express-api; the folder number matches it

**Requirements touched**: R-35, R-36 and R-37 (old model: channels and promote/demote, curated manifests, the delivery
status; the web app stops delivering them), R-33 (the publish preview problems' wording), R-20 (the preview title), R-09 (the language delete rule's wording), R-03
(`autoAddManifest` leaves the users client), R-04 (the token permissions' wording). No new id.

## Scope

Web app only (`cl-cms-react-app`). The API keeps its old routes and fields until issue #45; the web client simply stops
calling and reading them. Removed:

- The Manifests feature (`src/features/manifests`, its pages, model and tests), its lazy loaders, the `/manifests`
  icon in the side navigation and its prefetch mapping.
- The channel button (`ChannelButton`) and `useChannelActions` (promote/demote) with its spec; the client's
  `content.promote`, `content.previewDemote` and `content.demote`, the demotion cascade decoder and `ContentRef`.
- The old delivery banner and its polling (`DeliveryStatusProvider`, `DeliveryBanner`, `DeliveryBannerSlot`, the
  delivery context, `useDeliveryActions`, `deliveryModel`) and the old publishing client (`CmsApi.publish`: status,
  changes, rebuild, publish) with its DTOs, types and mock (`db.delivery`, the "touch" on every write).
- The manifests client namespace (`CmsApi.manifests`) with its DTOs, types, memory of public URLs and mock data
  (`db.manifests`, the seeded manifests, the mock's auto-add to "all-development").
- `autoAddManifest` from `AllowedUser`, `AllowedUserPatch`, `users.update` and the mock; `autoAddedTo` from the upload
  result handling.
- The channel from the client's `InventoryItem` (`status`) and `PreviewInfo` (`channel`), so the Preview dialog title
  no longer shows it.
- Old-model wording: the v2 preview's "has no pack in production", the language delete rule's "production,
  development" counts, the delete confirmation's "manifest dropdowns", the mock's retire message "new manifests", the
  MCP token permission hints "promote/demote, manifest edits", and the old comments.

Out of scope: the API (#45); the words "manifest" that mean something else (the build's prefetch manifest, a pack's
`manifest.json`, `package.json`); the redirect of old `/manifests` links to the languages list (spec 023, FR-002), which
is v2 behaviour for old bookmarks.

## Clarifications

### Analysis (speckit-analyze, 2026-12-11)

Every acceptance scenario maps to a task (US1 → T001; US2 → T002 to T005; US3 → T003, T005, T006); every FR has a
task; no constitution conflict. Fixed before implementing: the requirement ids (R-33 and R-20 added, R-35 named as
old model).

### Session 2026-12-11 (agent; answers taken from the issue, the living documents and the code)

- Q: Do old `/manifests` links still redirect? → A: **Yes.** Spec 023 FR-002 sends them to the languages list and
  replaces the history entry; it is how v2 treats old bookmarks, not old-model code. Only the navigation icon and the
  prefetch mapping go.
- Q: The API still sends `status` on content items, `channel` on previews and `gamesInProduction`/`gamesInDevelopment`
  on languages. Does the web drop them? → A: The client drops `status` and `channel` (nothing in v2 uses them; the
  decoders ignore fields they don't read). The language counts stay in the type because the delete rule needs a total,
  and the API has no other count yet (#45); only the wording that splits them into production and development goes.
- Q: The mock's content items keep an internal production/development state that its publish preview uses (the rule
  of spec 021). Is that removed? → A: No. It is the mock's model of the server's data, not a web feature; it is no
  longer visible through the client. Changing the mock's publish rule belongs with the API's change (#45).
- Q: What does the language delete rule say now? → A: "Cannot delete: this language has <n> game(s). Remove its
  content first." The confirmation says "It has no content. It will disappear from the upload dropdowns, and new
  content can no longer target this code until it is re-added."
- Q: What do the v2 publish problems say instead of "has no pack in production"? → A: "Its engine has no uploaded
  pack." and "The book "<slug>" has no uploaded pack." (v2: the newest uploaded version goes live).
- Q: What do the token permission hints say? → A: Edit: "Uploads plus edits: version notes, content and the
  language library" (badge title) and "(also edits content and the language library)" (radio detail).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Signed-in pages no longer poll the old delivery status (Priority: P1)

**Why this priority**: every signed-in page asks the server for the old delivery status every 2 s (10 s when current),
even on Publish where the banner is hidden: needless load, and old-model code in the shell.

**Independent Test**: render the signed-in app on several pages and check that no delivery status is requested and
no delivery banner shows.

**Acceptance Scenarios**:

1. **Given** a signed-in user on any page, **When** the page shows and time passes, **Then** the app makes no
   delivery-status request and shows no "Publish" banner, "Rebuild" or "Publish to app users" from the old flow.
2. **Given** the start-up bundle, **When** it is checked, **Then** it holds none of the delivery modules.

---

### User Story 2 - No Manifests or promote/demote code remains (Priority: P1)

**Why this priority**: the pages are hidden; their code, tests and client calls are dead weight and confuse readers.

**Independent Test**: the side navigation has no `/manifests` icon mapping, the prefetch map has no `/manifests`
entry, the client has no `manifests` namespace and no promote/demote calls, and old `/manifests` links still land on
the languages list.

**Acceptance Scenarios**:

1. **Given** any role, **When** the menu shows, **Then** it has no Manifests item (unchanged) and the icon map has no
   `/manifests` key.
2. **Given** the build's prefetch map, **When** it is read, **Then** it has no `/manifests` entry.
3. **Given** an old link to `/manifests/...`, **When** it is opened, **Then** the languages list shows (unchanged).
4. **Given** the API client (HTTP and mock), **When** its namespaces are listed, **Then** there is no `manifests` and
   no `publish`, and `content` has no `promote`, `previewDemote` or `demote`.

---

### User Story 3 - No old-model fields or wording (Priority: P2)

**Acceptance Scenarios**:

1. **Given** a user, **When** it is decoded or updated, **Then** it has no `autoAddManifest` and `users.update` sends
   none.
2. **Given** a language pack upload, **When** it answers, **Then** the mock adds the pack to no manifest.
3. **Given** a content item or preview, **When** it is decoded, **Then** it carries no channel, and the Preview
   dialog's title is the item's title alone.
4. **Given** a language with games, **When** its delete is refused, **Then** the reason counts its games without
   "production" or "development".
5. **Given** the Publish preview of an app whose engine or book has no pack, **Then** the problem says "has no
   uploaded pack", never "in production".
6. **Given** the MCP tokens page and the Languages delete confirmation, **Then** they say nothing of promote/demote or
   manifests.

### Edge Cases

- An API that still sends `autoAddManifest`, `status`, `channel` or `autoAddedTo`: the decoders ignore them.
- Old `/manifests` bookmarks keep landing on the languages list.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The signed-in shell MUST NOT request the old delivery status, nor render the old delivery banner.
- **FR-002**: The web app MUST NOT contain the Manifests feature, its routes' lazy loaders, its navigation icon or its
  prefetch mapping; old `/manifests` links MUST still redirect to the languages list.
- **FR-003**: The API client (HTTP and mock) MUST NOT offer the `manifests` or `publish` namespaces, nor `promote`,
  `previewDemote` or `demote`.
- **FR-004**: `AllowedUser`, `AllowedUserPatch` and `users.update` MUST NOT carry `autoAddManifest`; upload results
  MUST NOT carry `autoAddedTo`; the mock MUST NOT auto-add uploads to a manifest.
- **FR-005**: `InventoryItem` and `PreviewInfo` MUST NOT carry a channel; the Preview dialog title MUST be the title.
- **FR-006**: The language delete rule, the delete confirmation, the v2 publish problems, the token permission hints
  and the mock's retire message MUST NOT use old-model words (production/development channel, promote/demote,
  manifests).
- **FR-007**: The tests of removed code are removed with it; every remaining gate passes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Zero delivery-status requests from a signed-in page.
- **SC-002**: No source file under `src/` mentions curated manifests, promote/demote or channels, except the
  `/manifests` redirect and the mock's internal content state (see Clarifications).
- **SC-003**: The start-up bundle stays within the 150 kB budget (it can only shrink).

## Assumptions

- The API keeps its old routes and fields until #45; nothing here depends on their removal.
- Rollback at cutover relies on the old system, not on this code (the issue's decision of 11 Dec 2026).
