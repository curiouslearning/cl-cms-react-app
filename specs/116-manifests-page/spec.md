# Feature Specification: Manifests page, the next part

**Feature Branch**: `116-manifests-page` (from `origin/develop` at `11def32`)

**Created**: 2026-12-19

**Status**: Ready (clarified)

**Input**: Git Issue #116 "F12 · Manifests page: what each manifest delivers, and whether it is complete". #123 shipped
the first part (`specs/123-manifests-page/`: the list, one manifest, move a pin, add and remove a game). This branch
builds everything of the issue's page that does not need manifest states (#122, built separately in the API): the
design's two-panel layout, "New manifest", rename, describe and delete, switching a game on or off, retitling and
reordering, the "Language library assets delivered" card as far as the API gives it, and the header as far as the
data exists.

**Issue**: #116 in curiouslearning/cl-cms-express-api; the folder number matches it. Roadmap: Stage "F12 Manifests"
(F25's per-game check read only).

**Requirements touched**: R-52 (the manifest record: create, rename, describe and delete for editors, the grouped
list), R-53 (its games: on or off, title and order for editors), R-28 (the language's asset check and asset set shown
per manifest, read only; R-28 does not change), R-46 (loading, failure, keyboard, narrow screen, accessibility).

## Scope

Front end only, against the API's `docs/openapi.yaml` on its `develop` (`dcdd7c1`), unchanged here.

Left out on purpose (listed in the pull request): manifest states, Promote and the Development/QA/Production chips and
three-step bar (#122; the header and the list rows keep a place for a state chip and the bar), "Open worklist" (#41),
"not native reviewed" (#40), "Preview on device" (no such feature), who receives a manifest (#65), the download size
for a new device and the UI audio and UI text counts (the API gives neither per manifest: see Assumptions).

## Words used in this spec

As spec 123, plus:

- **Language manifest**: purpose `language`, one per language, made with it; the API refuses creating one (422
  `LANGUAGE_PURPOSE`) and deleting one (409 `LANGUAGE_MANIFEST`).
- **Other manifest**: purpose `study`, `pilot` or `other`.
- **Asset set**: `GET /api/languages/{code}/assets`: the library items the language's visible apps' rules match, each
  key once, and each visible app's check with its rules (needed, matching, short, failing items).

## Clarifications

### Session 2026-12-19

Answered by the implementing agent from the issue, spec 123, the design board "Manifests · to build", the API contract
and the living specs, with no human stop, as the workflow allows; each answer is an assumption a reviewer can overturn.

- Q: How do the two addresses fit the two-panel layout? → A: One page: the list panel on the left (a navigation named
  "Manifests list", grouped "Language manifests" then "Other manifests", each row a link with the name, the language
  and the purpose, the selected one marked current), the selected manifest on the right. `/manifests` shows the list
  and, on the right, "Choose a manifest from the list."; `/manifests/:id` shows that manifest. Each row is a real link,
  so deep links, Back and a new tab work, and the list stays in place (it is not read again) when another manifest is
  chosen. One `h1` "Manifests"; the manifest's name is an `h2`.
- Q: Narrow screens? → A: Below the `md` breakpoint one panel shows at a time: `/manifests` the list, `/manifests/:id`
  the manifest with "All manifests" above it. Written desktop-first with a max-width query (jsdom renders desktop).
- Q: Which purposes can "New manifest" create? → A: Study, pilot and other, never language (the API refuses it). The
  dialog asks purpose, language (draft and active languages; the API refuses a retired one), name (1 to 200) and
  description (optional, at most 2000). On success the new manifest opens and the list shows it.
- Q: Rename and describe? → A: "Edit name and description" (editors) opens a dialog with both fields, sent together
  with `expectedVersion`; nothing changed closes the dialog without a request.
- Q: Delete? → A: "Delete manifest" only for other manifests, after a destructive confirmation naming it; then the page
  goes to `/manifests` and the list drops it. A language manifest offers no delete.
- Q: On or off? → A: Each game row has "Switch off" or "Switch on" (named "Switch <game> off/on"), no confirmation (it
  is undone the same way). The #123 line "can't be switched on from this page yet" goes.
- Q: Retitle? → A: "Rename" per game opens a dialog with the title; empty resets to the default title (named in the
  dialog). The API trims it.
- Q: Reorder? → A: "Move up" and "Move down" per game (named "Move <game> up/down"; the first has no up, the last no
  down), each sending the whole order. Focus stays on the moved game's button where it still exists.
- Q: Conflicts? → A: As #123: every write sends the shown version; 409 `MANIFEST_CHANGED` says "Someone else changed
  this manifest. It was loaded again, so check it and try again." and the manifest is read again. Any other refusal
  shows the API's reason. Every write also reads the list again, so its version, counts and name follow.
- Q: "Language library assets delivered"? → A: A card under the games, from `GET /api/languages/{code}/assets` for the
  manifest's language. Counts by type: the asset set's items by type, "Letters", "Sounds", "Syllables", "Words",
  "Sentences" (only the types it has); a muted line says these are the items the language's visible apps need, worked
  out by the API per language. Missing: for each game of this manifest that the answer checks (its `appId`), each rule
  that is short: "<game>: <rule> — <short> short (<matching> of <needed> <type>)"; else "Nothing is missing for the
  games checked." Games of this manifest the answer does not check are counted: "<n> game(s) of this manifest are not
  checked here (switched off or not on the language's app list)." No download size, no UI audio or UI text counts:
  the API gives none per manifest. A failed read shows its reason with "Try again"; it does not hide the games.
- Q: The header? → A: The manifest's name (`h2`), its purpose chip, then "<language> (<code>) · Version <n> · changed
  <local time> by <who>", the description when there is one, and the editor's actions ("Edit name and description",
  "Delete manifest"). A state chip and the three-step bar (#122) go in this header later; nothing is shown for them now.

### Analysis (speckit-analyze, 2026-12-19)

- Coverage: FR-001 → T001; FR-002 to FR-004 → T002; FR-005 → T003; FR-006 → T004; FR-007 → T005; FR-008 → T006;
  FR-009 → T007; FR-010 → T008; FR-011 → T009; FR-012 → T002 to T009 (jest-axe in each). Every user story has a task.
- Gap settled: the list's group of a manifest whose purpose is `language` but whose language is unknown to the names
  list: grouped by purpose only; the language shows as its code.
- Gap settled: a reorder while the list of games changed elsewhere: the API refuses a stale `expectedVersion` (409),
  handled as every conflict.
- Gap settled: after deleting, the list may still be loading; the page goes to `/manifests` at once.
- Consistency: "Other manifests" covers study, pilot and other; the purpose chip words are spec 123's. No constitution
  conflict. No question left for a person.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Two panels (Priority: P1)

Anyone signed in opens Manifests and sees the list on the left, grouped, and the chosen manifest on the right.

**Acceptance Scenarios**:

1. **Given** manifests of both kinds, **When** `/manifests` opens, **Then** the list shows "Language manifests" then
   "Other manifests", each row a link with name, language and purpose, and the right panel says to choose one.
2. **Given** `/manifests/:id`, **When** it opens (deep link), **Then** that manifest shows on the right and its row is
   current; choosing another row shows it without reading the list again; Back returns to the previous one.
3. **Given** no manifest, **When** the page opens, **Then** the list says there are none yet and where they come from.
4. **Given** the list fails, **Then** its reason shows with "Try again".

### User Story 2 - Create, rename, describe, delete (Priority: P1)

**Acceptance Scenarios**:

1. **Given** an editor, **When** they create a study manifest of a language, **Then** it opens and the list shows it.
2. **Given** a refusal (retired language, a name taken in a way the API refuses), **Then** the dialog stays open with
   the API's reason.
3. **Given** a manifest, **When** an editor saves a new name and description, **Then** the header and the list show them.
4. **Given** an other manifest, **When** an editor deletes it and confirms, **Then** the page shows the list without it;
   cancel changes nothing. **Given** a language manifest, **Then** no delete is offered.

### User Story 3 - Switch on/off, retitle, reorder games (Priority: P1)

**Acceptance Scenarios**:

1. **Given** an "Off" game, **When** an editor presses "Switch on", **Then** it is on and the version goes up.
2. **Given** a game, **When** an editor renames it, **Then** the new title shows; an empty title resets to the default.
3. **Given** games, **When** an editor moves one up or down, **Then** the order changes.
4. **Given** a stale page, **When** any of these is sent, **Then** the conflict message shows and the manifest is read
   again.

### User Story 4 - Language library assets delivered (Priority: P2)

**Acceptance Scenarios**:

1. **Given** the language's asset set, **When** a manifest opens, **Then** counts by type show.
2. **Given** a game of this manifest with a short rule, **Then** the card names the game, the rule and how many are
   short; otherwise it says nothing is missing for the games checked.
3. **Given** the read fails, **Then** its reason shows with "Try again" and the games still show.

### User Story 5 - Contributors read only (Priority: P1)

1. **Given** a contributor, **Then** no "New manifest", edit, delete, switch, rename or move control is rendered.

### Edge Cases

- One write at a time; a second while one runs does nothing.
- A game removed by a refusal or a conflict: the manifest read again decides what shows.
- A manifest with one game: neither move button.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `CmsApi.gameManifests` gains `create`, `update`, `remove`, `changeEntry` and `order`, decoded as the API
  answers; the mock does the same with the API's refusals (`LANGUAGE_PURPOSE`, `LANGUAGE_RETIRED`,
  `LANGUAGE_MANIFEST`, `MANIFEST_CHANGED`, `BAD_REQUEST` for an order that does not name every game once).
- **FR-002**: `/manifests` and `/manifests/:id` are one two-panel page: the grouped list and the selected manifest
  (US1), with the list's loading, error with "Try again" and empty states.
- **FR-003**: Deep links, Back and keyboard work: rows are links, the current one is `aria-current="page"`.
- **FR-004**: Below `md`, one panel at a time, with "All manifests" on a manifest.
- **FR-005**: "New manifest" for editors (US2.1, US2.2).
- **FR-006**: "Edit name and description" for editors (US2.3).
- **FR-007**: "Delete manifest" for editors on other manifests only (US2.4).
- **FR-008**: "Switch on" / "Switch off" per game for editors (US3.1).
- **FR-009**: "Rename" per game for editors (US3.2).
- **FR-010**: "Move up" / "Move down" per game for editors (US3.3).
- **FR-011**: "Language library assets delivered" (US4).
- **FR-012**: Every write sends `expectedVersion` and handles `MANIFEST_CHANGED` as #123; the section stays lazy, uses
  `shared/ui` and theme tokens, and has zero jest-axe violations on each view and dialog.

## Success Criteria *(mandatory)*

- **SC-001**: Any manifest is one click from the list, and a link to it opens it directly.
- **SC-002**: An editor creates, renames, deletes a manifest and switches, retitles and moves a game without leaving
  the page.
- **SC-003**: Every state (loading, error, empty, read only) says what is happening in words.
- **SC-004**: Zero accessibility violations; start-up JavaScript within 150 kB gzip.

## Assumptions

- The API's `develop` (#121) is what the page talks to; the API releases before this web change.
- The asset set is per language (the language's visible apps), not per manifest; per-manifest counts, UI audio and UI
  text counts and a download size for a new device need an API change (listed in the pull request).
