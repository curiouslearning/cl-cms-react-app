# Feature Specification: Link a schema app to its engine

**Feature Branch**: `053-engine-schema-link` (from `origin/develop` at `0e27d89`)

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Web part only of issue #53 (F9 · Finish schema-driven authoring): link a schema app to
an engine in the web app. Show which engine an app's schema belongs to (Game library list and app page), and let an
admin link an app to an engine, change the engine, or unlink it, with the API's refusals shown properly."

**Issue**: #53 in curiouslearning/cl-cms-express-api ("F9 · Finish schema-driven authoring"); the folder number
matches it. This spec covers **only the issue's first part, "Web: link a schema to an engine"**. The other parts (new
reference kinds, schema on upload, AI pre-fill as a draft) wait on product decisions and are not built here.

**Roadmap**: Stage 2, F9 (schema-driven authoring).

**Requirements touched**: R-22 (the web part: show and set an app's engine link; the API part is already built by the
API's spec 040); R-46 (the new card and dialog meet the accessibility rules). No new requirement id.

## Scope

In this repository, front end only: the app client and its mock learn the app's engine link, the Game library list
shows each app's engine, and the app page gets an **Engine** card where an admin links, changes or unlinks the engine.
The API (spec 040 in `cl-cms-express-api`: `engineSlug` on `/api/apps`, `GET /api/engines/{slug}/schema`) is
already merged and does not change.

Not in scope: linking at creation time (the API accepts it, the New app form does not offer it; an admin links from
the app page right after creating), reading `GET /api/engines/{slug}/schema` (nothing in this part needs it: the link
is read from the apps; the structure editor, F8, will), and the issue's other three parts.

## Words used in this spec

- **Schema app** ("app" on screen): a game's gameplay data schemas and documents (Game library).
- **Engine**: an uploaded game engine (`ftm`, `crwp`), as listed on Content versions and Upload.
- **Link**: an app's engine. An engine has at most one app; an app at most one engine. The engine's **gameplay data
  schema** is the active schema version of its linked app.

## Clarifications

### Session 2026-12-11 (specify → clarify, no human in the loop; answered from the issue, the API's spec 040 and the specs)

- Q: Who may link? → A: Admins only. The API takes the link as an app change (`PATCH /api/apps/{id}`, admin only);
  every other role sees the link read-only.
- Q: Where does the link live in the UI? → A: In its own "Engine" card on the app page (S14), as the API's spec 040
  assumed ("shows the engine schema in the Game library in its own card"), plus an "Engine" column on the Game library
  list (S13), so anyone can see which app holds each engine's schema. The New and Edit app forms do not change.
- Q: Which engines can be picked? → A: The initialized engines (the API's `GET /api/engines`, what the web already
  reads for Content versions). An engine another app holds is listed, marked with that app's name, and cannot be
  picked; the server's 409 is still handled for a race.
- Q: Does changing or unlinking ask first? → A: Yes. Both leave the old engine without a gameplay data schema, so they
  ask through the shared confirmation (not red: nothing is deleted and it can be undone). A first link does not ask.
- Q: How is an engine named on screen? → A: By its slug (as the API stores the link) in the list and the card text;
  the picker shows "<title> (<slug>)".
- Q: What does a refused link show? → A: 409 `ENGINE_ALREADY_LINKED`: which app holds the engine, with a link to it,
  and the picker's list is read again. 400 (unknown engine, malformed slug) and anything else: the server's message.
  403 cannot happen from the UI (admins only) but would show the server's message too.
- Q: Does the card load the engines for every role, and what shows while they load? → A: Only for admins (the picker
  needs them; others see the slug from the app itself). While loading, the admin's picker area shows the shared
  "Loading…" line; the link statement above it shows at once.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Anyone signed in sees an app's engine (Priority: P1)

A person opens the Game library and sees, for each app, the engine whose gameplay data schema it holds; on the app's
page an "Engine" card says the same, or that the app is not linked.

**Why this priority**: The link is invisible in the web app today (PRD: R-22 partly built); seeing it is the base for
the admin's work and for everyone else.

**Independent Test**: Link an app through the client, open the list and the app page as any role.

**Acceptance Scenarios**:

1. **Given** an app linked to the engine `feed-the-monster`, **When** anyone opens the Game library, **Then** its row's
   "Engine" column shows `feed-the-monster`; an unlinked app's shows "Not linked".
2. **Given** that linked app, **When** anyone opens its page, **Then** the "Engine" card says its active schema version
   is the gameplay data schema of the engine `feed-the-monster`.
3. **Given** an unlinked app, **When** an editor or contributor opens its page, **Then** the card says it is not linked
   and that an admin links it, with no controls.

---

### User Story 2 - An admin links an app to its engine (Priority: P1)

An admin opens an unlinked app, picks its engine in the Engine card and saves. The engine's schema is now this app's.

**Why this priority**: It is the issue's first part and what F8, F7 and F28 build on.

**Independent Test**: As an admin, link an unlinked app and read it back.

**Acceptance Scenarios**:

1. **Given** an admin on an unlinked app, **When** they pick an engine no app holds and save, **Then** the link is
   saved without a confirmation, a toast says the app is linked to that engine, and the card shows the link.
2. **Given** an engine another app holds, **When** the admin opens the picker, **Then** that engine is listed with the
   other app's name and cannot be picked.
3. **Given** another admin linked a second app to the engine meanwhile, **When** this admin saves, **Then** the page
   says which app holds the engine with a link to it, nothing changes, and the picker is read again.
4. **Given** the server refuses the slug (unknown engine, 400), **When** the admin saves, **Then** the server's message
   shows by the action and nothing changes.
5. **Given** the engines cannot be loaded, **When** the card shows, **Then** it says so with a retry; the current link
   still shows.

---

### User Story 3 - An admin changes or removes the link (Priority: P2)

A wrong link is moved to another engine, or removed.

**Why this priority**: Needed to correct mistakes; less frequent than the first link.

**Independent Test**: As an admin, move a linked app to another free engine, then unlink it.

**Acceptance Scenarios**:

1. **Given** a linked app, **When** the admin picks another free engine and saves, **Then** a confirmation says the old
   engine will have no gameplay data schema until an app is linked to it; on confirm the link moves and a toast says
   so; on cancel nothing changes.
2. **Given** a linked app, **When** the admin picks "Not linked" and saves, **Then** a confirmation asks to unlink; on
   confirm the app is unlinked, the toast says so, and the engine becomes free for another app.
3. **Given** the picked engine is the current one, **When** the card shows, **Then** saving is not offered (the button
   is disabled with its reason).

### Edge Cases

- The app's schema versions and contents never move or change with the link; the confirmation says so.
- Deleting a linked app frees its engine (server rule); the list shows it free afterwards.
- No engine uploaded yet: the card says there is nothing to link to.
- A save in progress: the button says "Saving…" and ignores repeat clicks; the picker is locked.
- An API older than spec 040 sends no `engineSlug`: the app reads as not linked rather than failing to load.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The client reads each app's engine link (list and detail) as a slug or "none"; a missing field reads as
  none.
- **FR-002**: The client can set an app's link to an engine or remove it, changing nothing else of the app.
- **FR-003**: The Game library list shows an "Engine" column: the linked engine's slug, or "Not linked".
- **FR-004**: The app page shows an "Engine" card to every role, stating the link or its absence.
- **FR-005**: Only admins get the picker and the save action, and only their card loads the engines and apps it needs
  (with the shared loading line until then). The picker lists "Not linked" and every initialized
  engine as "<title> (<slug>)"; an engine another app holds shows " — linked to <app>" and cannot be picked.
- **FR-006**: Changing or removing an existing link asks first through the shared confirmation; a first link does not.
- **FR-007**: A refusal because another app holds the engine names that app, links to it, and reloads the picker's
  data; any other refusal shows the server's message by the action. Nothing changes on a refusal.
- **FR-008**: The mock follows the API's rules: admins only (403 otherwise), unknown or empty slug 400
  `VALIDATION_ERROR` at `engineSlug`, an engine held by another app 409 `ENGINE_ALREADY_LINKED` with
  `{ engineSlug, appId, appName }`, re-linking to the same engine is a no-op, null unlinks, the slug is trimmed.
- **FR-009**: The card and its dialog have zero axe violations; the picker has a visible label; busy controls use
  `aria-disabled`.

### Key Entities

- **App** (existing): gains its engine link (an engine slug or none).
- **Engine** (existing): slug and title; free, or held by one app.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An admin links an unlinked app to its engine from the app page in one pick and one save.
- **SC-002**: Every role can tell, from the Game library list alone, which app holds each engine's schema.
- **SC-003**: No refused link leaves the screen showing a link the server does not have.
- **SC-004**: All existing Game library, app page and client tests still pass.

## Assumptions

- The API is at spec 040 or later (merged); the web reads it as documented in its `docs/openapi.yaml`.
- Seeded mock apps start unlinked, as the API's fixtures do.
- Engines are never deleted through the API, so a link never points at a missing engine.
- Linking on the New app form is left out: one place to link keeps the rules in one card, and a new app is linked from
  its page right after creating.
