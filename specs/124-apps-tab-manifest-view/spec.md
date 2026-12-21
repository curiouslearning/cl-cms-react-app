# Feature Specification: The Apps tab is a view of the language manifest

**Feature Branch**: `124-apps-tab-manifest-view-web` (from `origin/develop` at `3fa9965`)

**Created**: 2026-12-21

**Status**: Ready (clarified)

**Input**: Git Issue #124 in curiouslearning/cl-cms-express-api, "Apps tab and the language app MCP tools become
views of the manifest": a language's Apps tab and the language app tools show what the language's manifest holds, so
there is one list and not two. Web part: the Apps tab reads the manifest. Depends on #121, part of #116.

**Issue**: #124 in curiouslearning/cl-cms-express-api; the folder number matches it. Roadmap: F12 Manifests, stage
of the manifests work (#116). The API part is the API's `specs/124-apps-tab-manifest-view` (same issue, its own
branch).

**Requirements touched**: R-29 (the language's app list: it names its language manifest, version and state), R-30
(the Apps tab's changes: they change the language manifest; an app added back takes its default title; none while
the manifest is in QA), R-55 (manifest states: the Apps tab shows the state and the QA lock in words).

## Scope

Front end only, plus the mock API. The API decides, in its own spec (Q1 there), that the Apps tab and the
`language_apps_*` tools **stay editable** and write the language manifest and nothing else; this branch makes the web
app say so and makes the mock answer as the API now does.

Left out on purpose: retiring the Apps tab; moving pins from the Apps tab (the Manifests page does that); showing
manifests other than the language manifest.

## User Scenarios & Testing

### US1: An editor sees which manifest the Apps tab shows (P1)

An editor opening a language's Apps tab sees that the list is its language manifest: its version and state, with a
link to the manifest on the Manifests page.

**Acceptance**

1. Given a language whose language manifest is at version 4 in Development, when the Apps tab shows, then it reads
   "These apps are the language manifest, version 4, Development" (the state as a word) and links "Open in Manifests"
   to `/manifests/<id>`.
2. Given an answer without a manifest (`manifest` null or absent), when the Apps tab shows, then no manifest line is
   shown and the list works as before.

### US2: A manifest in QA cannot be changed from the Apps tab (P1)

**Acceptance**

1. Given a language whose language manifest is in QA, when an editor opens the Apps tab, then the list has no
   controls (as for a contributor) and a note says "This language's manifest is in QA, so its apps can't be changed
   here. Move it back to Development on the Manifests page first." (the manifest line above links to it).
2. Given a manifest in Development or Production, when an editor opens the tab, then the controls are there.

### US3: An app added back takes its default title (P1)

**Acceptance**

1. Given an app with an edited title, when an editor removes it, then the "Removed" row shows its default title at
   once; when it is re-added, it comes back at the end of the list, on, with its default title.
2. The Remove confirmation says the app leaves the language manifest with its edited title and comes back at the end
   with its default title; the "Removed" card says the same of re-adding.

### US4: Reset switches an app on with its default title and keeps its place (P2)

**Acceptance**

1. Given an app that is on with its default title, when the row shows, then there is no "Reset" (its place is not an
   override any more: every game of a manifest has a position).
2. Given an app that is off or has an edited title, when Reset is chosen, then it shows at once on, with its default
   title, in the same place.

### US5: The mock answers as the API does (P1)

The mock's Apps tab is a view of the mock's language manifest and writes it, as the API's does since #124.

**Acceptance**

1. The list is the language manifest's games in position order (`order` = position), then the games with a language
   pack not in it as `removed` (default title, `order` null, by title then key), with `manifest { id, version, state }`.
2. Each write changes the language manifest (its version goes up by one and names who changed it); an unchanged
   write changes nothing. Removing takes the game out with its title; on, off or reset of a game not in it adds it at
   the end with its default title and the newest version of each part.
3. A key that is not in the list is 404; a title on a removed app is 404; an order that does not name each app that
   is not removed exactly once is 400 and changes nothing; every write of a language whose manifest is in QA is 409
   `MANIFEST_IN_QA`.
4. The Manifests page and the Apps tab show the same list: a change on one is seen on the other.

### Edge cases

- The language has no lang packs: unchanged ("This language has no lang packs yet").
- A save fails: unchanged (undone, with the reason).
- An old answer without `manifest`: the list still decodes (US1.2).

## Requirements

- **FR-001**: `LanguageAppList` carries `manifest: { id, version, state } | null`, decoded from the API (absent reads
  as null).
- **FR-002**: The Apps tab shows the manifest line of US1 when `manifest` is not null.
- **FR-003**: When `manifest.state` is `qa`, the Apps tab is read-only for everyone, with the note of US2.
- **FR-004**: `withState(…, 'removed')` and re-adding show the default title; `withReset` keeps the app's order.
- **FR-005**: "Reset" shows only when an app is off or has an edited title (`canReset`).
- **FR-006**: The copy of Remove, "Removed" and Reset says what the manifest does (US3.2, US4).
- **FR-007**: The mock follows US5; the mock keeps no override rows for the Apps tab.

## Clarifications

### Session 2026-12-21 (answered by the agent from the living documents)

- Q1: Editable or read-only? → Editable, writing the language manifest (the API's spec Q1, from the API PRD R-30 and
  R-38). The web app keeps every control and adds the QA lock.
- Q2: Where does the state hint go? → Above the list, next to "Changes here go live…", as a sentence with the state
  as a word (never colour alone, R-46); in QA, a note replaces the controls. This builds the web DEVSPEC's "Not built:
  a state hint on the Languages Apps tab".
- Q3: Does the Apps tab move pins or show "newer version"? → No: the Manifests page does (left out).
- Q4: Keep the "Removed" heading? → Yes: the API's state is still `removed`; only its copy changes.
- Q5: Does `order` still count for Reset? → No: every manifest game has a position, so order would always show
  Reset; Reset is for off or an edited title.
- Q6: Do Home and the activity library read the manifest list in the mock? → Yes, as the API's do since #121: they
  call the same mock builder.

### Decision (2026-12-21, George)

- Titles of removed and re-added apps: accepted. A game removed from a language's app list, or removed and added back,
  takes its default title; the custom title of a game already removed is dropped too, with no data step. Removed games
  are never published. The Apps tab shows the default title for a removed or re-added app (FR-004, FR-005).

### Analyze (2026-12-21)

- Every FR maps to a task (tasks.md). No contradiction with the living documents: the UISPEC's Reset tooltip ("Clear
  this app's title, on/off and order") and the DEVSPEC's "The mock's Apps tab does not write manifests" change in T006
  and T007.
