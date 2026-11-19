# Feature Specification: CMS Frontend Migration

**Feature Branch**: `001-cms-frontend`

**Created**: 2026-09-30

**Status**: Draft

**Input**: User description: "Look into ../Curious-Learning-Deploy/ and extract the frontend aspect of the cms app into
this project, migrate it to react. use proper react routing. mock data for now to be able to test and navigate. mocks
should be hot-swapped with actual api calls. api calls are being done in separate agent. use spec files for testing and
store them along side their target file."

## Context

The Curious Reader content CMS is today a single server-rendered admin page (`server/adminUi.ts` in
`Curious-Learning-Deploy`, served at `/admin`). It holds seven sections (Languages, Inventory, Manifests, Upload,
Publish, MCP tokens, User Management), a delivery-status banner, a game preview dialog and a one-time token reveal
dialog. Navigation between sections only toggles visibility, so no section has its own address.

This feature rebuilds that frontend as a standalone single-page application in this repository with one address per
section. It runs entirely against **mock data** until the real API clients, which another agent is building, are
plugged in behind the same interfaces.

Three roles exist and gate what a signed-in person can do:

- **admin**: everything, including User Management and every user's MCP tokens.
- **user**: everything except User Management.
- **contributor**: upload only. Every other section is read-only, and they can mint only upload-only tokens.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in and navigate the CMS by address (Priority: P1)

A staff member opens the CMS. If they are not signed in, they see a sign-in screen. Once signed in they see a header
with their email, role and a Sign out button, a side navigation listing the sections their role may open, and the
section content. Each section has its own address, so the browser's back and forward buttons, reloads and shared links
all land on the same section.

**Why this priority**: every other story depends on the shell, the routes and the sign-in gate.

**Independent Test**: With mock data, sign in as each role, move between sections with the navigation and the browser
history, and open an unknown address.

**Acceptance Scenarios**:

1. **Given** I am not signed in, **When** I open any CMS address, **Then** I see the sign-in screen with a "Sign in with
   Google" action, and none of the sections are shown.
2. **Given** sign-in is not configured on the server, **When** I open the sign-in screen, **Then** I see a notice that
   Google sign-in is not configured and no sign-in action.
3. **Given** I am signed in, **When** I open the root address, **Then** I am taken to the Languages section.
4. **Given** I am signed in, **When** I choose a section in the navigation, **Then** the address changes to that
   section's address, the section is shown, and the navigation marks it as the current page.
5. **Given** I moved from Languages to Inventory, **When** I press the browser's back button, **Then** Languages is
   shown again.
6. **Given** I am signed in as a user or contributor, **When** I look at the navigation, **Then** User Management is not
   listed, and opening its address directly shows a "not authorized" message.
7. **Given** I am signed in, **When** I open an address that matches no section, **Then** I see a "page not found"
   message with a link back to the CMS home.
8. **Given** I am signed in, **When** I press Sign out, **Then** I return to the sign-in screen.
9. **Given** my session expires, **When** any request reports it, **Then** I return to the sign-in screen with a notice
   saying my session expired.

---

### User Story 2 - Manage supported languages (Priority: P1)

A staff member views the supported languages and adds, edits or deletes one. The language list is the source of truth
that uploads and manifests draw from.

**Why this priority**: Languages is the default landing section, and uploads and manifests depend on it.

**Independent Test**: With mock data, list languages, add one, edit its names, delete one without content, and confirm
that a language with content cannot be deleted.

**Acceptance Scenarios**:

1. **Given** languages exist, **When** I open Languages, **Then** I see a table with each language's code, display name,
   native name, description, and counts of games in production and in development.
2. **Given** I am an admin or user, **When** I choose "Add language", fill in the code and display name, and save,
   **Then** the new language appears in the table and I see a confirmation.
3. **Given** I am adding a language, **When** I save without a display name or without a code, **Then** I see an
   error naming the missing field, and nothing is saved.
4. **Given** I am adding a language, **When** I look at the form, **Then** I am warned that the code can never be
   changed later.
5. **Given** a language exists, **When** I choose Edit, **Then** the code is shown but can't be changed, and saving
   updates the display name, native name and description.
6. **Given** a language has no games, **When** I delete it and confirm, **Then** it disappears from the table.
7. **Given** a language has games in production or development, **When** I look at its Delete action, **Then** the
   action is disabled and explains how many games block the deletion.
8. **Given** I am a contributor, **When** I open Languages, **Then** I see the table and a read-only notice, and there
   are no add, edit or delete actions.
9. **Given** add and edit forms have their own addresses, **When** I reload the page while editing a language, **Then**
   the edit form for that language is shown again.

---

### User Story 3 - Browse the content inventory and change release channels (Priority: P2)

A staff member browses all uploaded content as a tree (engine → core → language packs), sees each item's version,
channel, size and notes, promotes development items to production or demotes production items, edits version notes,
and sets an engine's screen orientation.

**Why this priority**: promoting and demoting content is the main release-management task.

**Independent Test**: With mock data, open Inventory, expand an engine, promote an item, demote an item that has
dependants, and edit notes.

**Acceptance Scenarios**:

1. **Given** content exists, **When** I open Inventory, **Then** I see one group per engine (sorted by title) showing
   its slug and a count of cores or languages. Inside each group are the engine runtime versions, then each core
   (sorted by title) with its core packs and language packs, then the engine's own language packs (sorted by language
   name).
2. **Given** an item is listed, **When** I look at it, **Then** I see its label, version, channel (production or
   development) and a readable size such as "1.5 MB".
3. **Given** no content exists, **When** I open Inventory, **Then** I see "No content yet."
4. **Given** I am an admin or user and an item is in development, **When** I activate its channel badge and confirm,
   **Then** it is promoted to production and the list refreshes.
5. **Given** I am an admin or user and a production item has dependants, **When** I activate its channel badge,
   **Then** I first confirm the demotion, then I am shown the dependent items that will also be demoted and must
   confirm again. After confirming, I see how many dependants were demoted too.
6. **Given** I cancel either confirmation, **When** the dialog closes, **Then** nothing changes.
7. **Given** I am an admin or user, **When** I edit an item's version notes and save, **Then** the new notes are shown
   under the item. Clearing them removes the notes.
8. **Given** I am an admin or user, **When** I change an engine's orientation (portrait, landscape or auto), **Then** it
   is saved and I see a confirmation.
9. **Given** I am a contributor, **When** I open Inventory, **Then** channels, notes and orientation are shown as plain
   text with no actions.

---

### User Story 4 - Curate manifests (Priority: P2)

A staff member lists manifests, creates or edits one, and chooses which content it includes. There are two kinds of
manifest. A **language** manifest is one per language and uses a checklist of that language's content. An **other**
manifest (tests, studies, pilots; development only) uses an ordered list of entries. Adding development-channel
content needs a double confirmation. The protected "all-development" manifest can't be edited or deleted.

**Why this priority**: manifests decide what devices receive. This is the second core curation task.

**Independent Test**: With mock data, create a language manifest, tick content, change an entry's settings, create an
"other" manifest, add and reorder entries, and delete a manifest.

**Acceptance Scenarios**:

1. **Given** manifests exist, **When** I open Manifests, **Then** I see a table with each manifest's name, type,
   language, entry count, status (the number of broken entries, the number of development entries, or "ok"), whether
   it is enabled, and when and by whom it was last edited. The protected manifest carries a "protected" badge.
2. **Given** I choose a manifest in the table, **When** its editor opens, **Then** the address identifies that manifest,
   and I see its name, type, enabled state, description and static URL.
3. **Given** a new language manifest, **When** I pick a language, **Then** the display and native names are filled in
   from the language, and a checklist of every content item available in that language appears.
4. **Given** a saved language manifest, **When** I tick or untick a checklist row, **Then** the change is saved straight
   away and the row shows the entry's channel and its resolved packs, or its problems if it is broken.
5. **Given** an included checklist row, **When** I open its settings and change the title override, user type
   (engine default, child, parent or both), channel, pinned version (track latest or a specific stored version) or
   cacheable flag, and save, **Then** the entry is updated.
6. **Given** I switch an entry to the development channel, **When** I am asked to confirm twice, **Then** the change
   applies only if I confirm both times.
7. **Given** an "other" manifest, **When** I add an entry, move entries up or down, remove one, and save, **Then** the
   manifest keeps that order and content.
8. **Given** I save a manifest without a name, or a language manifest without a language, **Then** I see an error, and
   nothing is saved.
9. **Given** a saved manifest that isn't protected, **When** I delete it and confirm, **Then** I return to the list and
   it is gone.
10. **Given** the protected manifest, or given I am a contributor, **When** I open the editor, **Then** every field is
    read-only, and there are no save or delete actions.

---

### User Story 5 - Reserve slugs and upload content (Priority: P3)

A staff member reserves permanent engine and core slugs, then uploads an engine ZIP, a core content ZIP or a language
pack ZIP (with an optional icon). New uploads always land in the development channel.

> **Superseded by [spec 019](../019-lang-pack-icon-required/spec.md) (2026-11-19, CLT-238)**: a language pack upload now needs its app icon (PNG, at most 2 MB); the form refuses one without it, so scenario 7's "valid upload" of a language pack includes an icon. The text above is kept for history.

**Why this priority**: uploading is essential, but a person can check inventory and manifests without it.

**Independent Test**: With mock data, reserve an engine slug, upload an engine, reserve a core slug, upload core
content and a language pack, and see them in Inventory.

**Acceptance Scenarios**:

1. **Given** I enter a new engine slug, **When** I reserve it and confirm the warning that it is permanent, **Then** it
   becomes selectable for an engine upload, and I see a confirmation.
2. **Given** an initialized engine with a core level, **When** I reserve a core slug for it and confirm, **Then** that
   core becomes selectable for core-content uploads.
3. **Given** I pick a reserved engine for the engine upload, **When** the engine already has metadata, **Then** the
   title, URL template, core-level choice and orientation are filled in from it.
4. **Given** I upload a file without choosing one, **When** I submit, **Then** I see "Choose a ZIP", and nothing is
   uploaded.
5. **Given** a language pack upload, **When** I have not picked a language, **Then** I am told to pick one, with a
   pointer to the Languages section.
6. **Given** the engine I picked for a language pack has no core level, **When** I look at the core selector, **Then**
   it is disabled.
7. **Given** I complete a valid upload, **When** it finishes, **Then** I see a confirmation that says it landed in the
   development channel, and Inventory lists the new item.

---

### User Story 6 - Watch delivery status and publish (Priority: P3)

A staff member sees, on every section, a banner that shows whether the published content is current. The Publish
section shows the detail. From there they can see what changed since the last publish, start a full reconciliation
and publish to the PUBLIC bucket.

**Why this priority**: publishing is rarer than curation, but it's the only way changes reach devices.

**Independent Test**: With mock data, check that the banner reflects the status, open the publish detail, list changes,
and start a publish.

**Acceptance Scenarios**:

1. **Given** I am signed in, **When** any section is shown, **Then** a status banner announces one of: current on
   PUBLIC, not yet current, delivery in progress, or delivery failed. It includes the CMS and PUBLIC states and their
   revisions, and it has a link to the publish detail.
2. **Given** delivery is in progress, **When** time passes, **Then** the banner refreshes itself more often than when
   delivery is current.
3. **Given** delivery failed and I am an admin or user, **When** I look at the banner, **Then** it shows the error and a
   Retry action.
4. **Given** I open Publish, **When** it loads, **Then** I see the last publish time with a relative age (for example,
   "3 days ago"), the CMS and PUBLIC bucket backends with their artifact counts, the CDN purge configuration, and the
   CMS reconciliation and PUBLIC publishing details.
5. **Given** I ask what changed since the last publish, **When** the answer arrives, **Then** I see grouped lists of
   uploaded content, promotions, demotions, manifest changes and new languages. If nothing changed, I see "No changes
   since the last publish."
6. **Given** I am an admin or user, **When** I choose "Publish to PUBLIC bucket", **Then** the button shows
   "Publishing…" and is disabled until the status reports it has finished.
7. **Given** I am a contributor, **When** I open Publish, **Then** I can see the status but have no reconcile or
   publish actions.

---

### User Story 7 - Manage personal MCP tokens (Priority: P3)

A staff member creates named API tokens that MCP clients use, sees the value exactly once, copies it, and deletes
tokens. Admins also see and delete every user's tokens, grouped by owner.

**Why this priority**: it matters to automation users, but it's independent of content curation.

**Independent Test**: With mock data, create a token, copy it from the one-time dialog, close the dialog, see the
token listed with only its last four characters, and delete it.

**Acceptance Scenarios**:

1. **Given** I enter no token name, **When** I choose Create token, **Then** an inline error says "Give the token a
   name", and nothing is created.
2. **Given** I enter a name and permission, **When** I create the token, **Then** a dialog shows the full value once and
   warns me that it can't be viewed again.
3. **Given** the dialog is open, **When** I choose Copy token, **Then** the value is copied and I see "Token copied to
   clipboard". If copying fails, the value is selected and I'm told to copy it by hand.
4. **Given** I close the dialog, **When** I look at my tokens, **Then** the new token is listed with its name,
   permission, a masked value ending in its last four characters, and its creation time.
5. **Given** I am a contributor, **When** I create a token, **Then** only the "Upload only" permission is offered.
6. **Given** I delete a token and confirm, **When** the deletion finishes, **Then** it is no longer listed.
7. **Given** I am an admin, **When** I open MCP tokens, **Then** I also see every user's tokens grouped by owner email,
   and I can delete any of them.

---

### User Story 8 - Manage who can sign in (Priority: P3)

An admin manages the list of people allowed to sign in, sets each person's role and auto-add manifest, adds people and
removes them.

**Why this priority**: it's admin-only and changes rarely.

**Independent Test**: With mock data as an admin, add a user, change their role and auto-add manifest, and remove them.

**Acceptance Scenarios**:

1. **Given** I am an admin, **When** I open User Management, **Then** I see each person's email, role, auto-add
   manifest, note and who added them.
2. **Given** I enter an email, note and role, **When** I add the user, **Then** they appear in the list. Adding with an
   empty email shows "Enter email".
3. **Given** a listed person, **When** I change their role or auto-add manifest, **Then** the change is saved and
   confirmed. If saving fails, the previous value comes back.
4. **Given** a listed person, **When** I remove them and confirm, **Then** they are no longer listed.

---

### User Story 9 - Preview a language pack (Priority: P4)

A staff member opens a playable preview of a language pack inside a phone-shaped frame, sized for the engine's
orientation, with a console panel that shows the game's log output and boot status.

**Why this priority**: it's a convenience for quality checks. Every other flow works without it.

**Independent Test**: With mock data, open a preview from Inventory, see the title, status and console, and close it
with Escape.

**Acceptance Scenarios**:

1. **Given** a language pack in Inventory, **When** I activate its thumbnail, **Then** a preview dialog opens with the
   pack's title and channel, a phone frame in the engine's orientation, and a status of Waiting, then Booting.
2. **Given** the game posts log messages, **When** they arrive, **Then** each is listed with a time and a level, and the
   status becomes Running when the game reports it's ready, or Error when it logs errors first.
3. **Given** the preview can't be loaded, **When** the dialog opens, **Then** it says "Preview unavailable" with the
   reason.
4. **Given** the dialog is open, **When** I press Escape or choose Close, **Then** the dialog closes and the game stops.

### Edge Cases

- An expired session during any action returns the person to sign-in with the session-expired notice, and it doesn't
  show a generic error.
- A failed request shows the server's error message in a transient notification, and the section stays usable.
- Loading states read "Loading…" until the data arrives. A failed load shows the error in place of the content.
- A manifest entry that no longer matches any inventory item stays visible in the checklist, marked "not in
  inventory", so it can be unticked.
- A pinned version that is no longer stored is shown as "missing".
- Opening the editor address of a manifest or language that doesn't exist shows a "not found" message with a way back
  to the list.
- A deep link to a section that the person's role can't use shows "not authorized". It never shows the section.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST give each section, and each sub-view that needs to survive a reload (add language, edit
  language, new manifest, manifest editor), its own address. Browser history MUST move between them.
- **FR-002**: The system MUST show only the sign-in screen until a session is established, and it MUST return to the
  sign-in screen with a session-expired notice when a request reports an expired session.
- **FR-003**: The system MUST derive every permission from the signed-in person's role (admin, user, contributor), as
  described in Context. A person with no role MUST be treated as a contributor.
- **FR-004**: The system MUST hide User Management from non-admins and refuse its address for them.
- **FR-005**: All data access MUST go through typed, per-section data interfaces. The pages MUST NOT know whether an
  interface is backed by mock data or by the real server.
- **FR-006**: The system MUST ship an in-memory mock implementation of every data interface, seeded with realistic
  data for every section and role, and it MUST keep changes made during a session (add, edit, delete, promote and so
  on) until the page reloads.
- **FR-007**: Switching between the mock and the real implementations MUST be a single configuration switch at startup.
  Plugging in a real implementation MUST need no change to any page or component.
- **FR-008**: The mock MUST be able to simulate the failures the pages handle: an error message, and an expired
  session.
- **FR-009**: Every destructive or irreversible action (delete language, delete manifest, delete token, remove user,
  reserve slug, promote, demote, and adding development content to a manifest) MUST ask for confirmation first. Adding
  development content MUST ask twice.
- **FR-010**: The system MUST report the outcome of each action with a transient notification that is announced to
  assistive technology.
- **FR-011**: The delivery status banner MUST be visible on every section while signed in. It MUST refresh
  periodically: faster while delivery is not current, slower once it is.
- **FR-012**: The sections MUST reproduce the content, labels, rules and role gates of the current admin page listed in
  User Stories 2–9.
- **FR-013**: Every interactive element MUST work from the keyboard and have an accessible name. Dialogs MUST trap
  focus and close on Escape.
- **FR-014**: Each page, component and domain module MUST have a spec file beside it covering its acceptance
  scenarios.

### Key Entities

- **Session user**: email, optional picture, role. Also whether sign-in is configured.
- **Language**: code (permanent), display name, native name, description, games in production, games in development.
- **Inventory item**: id, kind (engine runtime, core pack, language pack), engine slug and title, whether the engine has
  a core level, optional core slug and title, optional language code and name, version, channel (production or
  development), size, whether it has an icon, and optional version notes.
- **Engine**: slug, title, URL template, whether it has a core level, orientation (portrait, landscape or auto).
- **Slug reservation**: engine slugs (with an initialized flag and optional engine metadata) and core slugs (engine
  slug + slug).
- **Manifest**: id, type (language or other), name, language code, display and native names, description, enabled,
  development-only flag, ordered entries, last edited time and editor.
- **Manifest entry**: engine slug, optional core slug, language code, channel, pinned version or track latest, title
  override, user type, cacheable.
- **Resolved entry**: valid or broken (with problems), resolves-to-development flag, default title, and resolved packs
  (name, version, size, channel, item id).
- **Allowed user**: email, role, auto-add manifest, note, added by.
- **MCP token**: id, name, permission (upload or edit), last four characters, creation time, owner email. The full
  value is available only in the creation response.
- **Delivery status**: CMS reconciliation state, PUBLIC publishing state, revisions, timings, errors, backends and
  artifact counts, CDN configuration, last publish time.
- **Changes since publish**: uploads, promotions, demotions, manifest changes, new languages.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reviewer can reach every section and sub-view by address, reload it, and get back to it with browser
  history, all with no server running.
- **SC-002**: Every acceptance scenario in this spec is covered by an automated test or justified as manual in the test
  plan, and the full test suite passes.
- **SC-003**: Swapping the mock data layer for the real one touches only the data-layer wiring. No page or component
  file changes.
- **SC-004**: Each role (admin, user, contributor) can be exercised end to end against the mock, and each sees exactly
  the actions this spec grants it.
- **SC-005**: Keyboard-only use can complete every primary flow in User Stories 1–8.
- **SC-006**: Lint, type checking, tests and the production build all pass.

## Assumptions

- The real server keeps today's endpoints and payloads. The data interfaces mirror them so the other agent's clients
  can implement them directly.
- The Google sign-in flow stays a server redirect. In mock mode, the sign-in screen instead offers a way to sign in as
  any of the three roles, so each role can be tested.
- The CMS is served from its own origin or a base path. Addresses are path-based. The exact deployment base path is a
  configuration detail.
- The game preview in mock mode loads a small built-in demo page instead of real game content, so the dialog's
  behavior can be exercised without packs.
- Visual styling follows this project's design system (shadcn/ui and Tailwind) rather than copying the old page's CSS
  pixel for pixel. Labels and messages are kept.
- Uploads in mock mode record the metadata and file name only. No file content is stored.
- Out of scope: the public landing page, the device app, the server itself, and the real API clients.
