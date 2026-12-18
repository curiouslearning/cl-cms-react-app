# Feature Specification: Manifests page

**Feature Branch**: `123-manifests-page` (from `origin/develop` at `0d7c1d5`)

**Created**: 2026-12-18

**Status**: Ready (clarified)

**Input**: Git Issue #123 "F12 · Manifests page in the web app": staff can see each manifest on a Manifests page (its
games, the version each part pins, whether a newer one exists, the games' asset checks) and editors can change it.
New page "Manifests" under Release in the menu, every role; changes for editors. The person's priority for this
branch: staff can see manifests and **move a pin**. Part of #116; the data comes from #121 (merged in the API's
`develop`: `/api/game-manifests/*`, API DEVSPEC section 39).

**Issue**: #123 in curiouslearning/cl-cms-express-api; the folder number matches it. Roadmap: "F12 Manifests" (with
F25's cross-check read only).

**Requirements touched**: R-52 (the manifest record: this change gives it its web screen, read for everyone), R-53
(its games with pinned versions: seen by everyone; add, remove and move a pin for editors), R-19 (deleting a version a
manifest pins is refused: the Content versions page now says so in words), R-02 (a new menu item for every role),
R-46 (the page's loading, failure and accessibility). R-28's per-game check is shown read only; R-28 does not change.

## Scope

Front end only. A new section **Manifests** (`/manifests`, and `/manifests/:id` for one manifest) in the Release
group, above Publish, with its API client (`CmsApi.gameManifests`) and a mock that keeps manifests in memory, made
from each language's app list as the API's start-up step makes them. `/manifests/*` stops redirecting to Languages.

Left out on purpose (listed in the pull request): manifest states and promote (#122, undecided), "New manifest",
rename, describe and delete a manifest (the routes exist; not this branch's priority), switching a game on or off,
retitling and reordering in a manifest (the language manifest's own page, the Apps tab, already does these),
"not native reviewed" (#40), "Open worklist" (#41), "Preview on device" (no such feature), the "Language library
assets delivered" counts and download size (they are on the Language assets page, which the cross-check notice links
to), and Home's cross-check row (#111).

## Words used in this spec

- **Manifest**: a list of games for one language, each part pinned to one version (API DEVSPEC 39). Each language has
  one **language manifest** (what Publish ships); **study**, **pilot** and **other** manifests are not published.
- **Part**: the engine, the book (book games only) or the language pack of a game.
- **Pin**: the version of a part the manifest uses. **Newer version available**: the API's `newerAvailable`.
- **Ships**: the API's `visible`: the game is on and has no problem.
- **Asset check**: the game's check against the language library (`include=checks`): complete, warnings, short
  (`blocking`), no requirements, or couldn't run.

## Clarifications

### Session 2026-12-18

Answered by the implementing agent from the issue, #116, #121, the API contract (`docs/openapi.yaml` on the API's
`develop` at `820e29a`, DEVSPEC 39) and the living specs, with no human stop, as the workflow allows; each answer is an
assumption a reviewer can overturn.

- Q: One page with a list and a detail beside it, or two addresses? → A: Two addresses: the list at `/manifests` and a
  manifest at `/manifests/:id`, so a manifest can be linked and Back returns to the list; the menu item "Manifests"
  stays current on both, as "Game library" does on `/apps/:id`.
- Q: Where does the menu item go? → A: In "Release", above "Publish": pins are set first, then published.
- Q: How does an editor choose the version to pin, and from what list? → A: Each part of each game has a version select
  (editors only) listing the uploaded versions of that part (same kind, engine, book and, for a language pack, the
  manifest's language), newest first, from the content versions list the CMS already reads. Choosing another version
  asks first ("Move the pin?", naming the game, the part, the old and the new version, and that a language manifest's
  change ships on the next Publish); "Cancel" leaves the select on the pinned version. A version the API refuses (not
  ready, gone) shows the API's message and nothing changes.
- Q: What does adding a game offer? → A: The API's `available` games (a ready language pack in the language, not yet
  listed), by default title, with what adding would pin; "Add game" adds the chosen one at the end. No confirmation:
  nothing is lost and the game can be removed.
- Q: Remove? → A: "Remove" per game, editors only, after a destructive confirmation; the game can be added again.
- Q: Two people change the same manifest? → A: Every write sends the version the page shows (`expectedVersion`). A 409
  `MANIFEST_CHANGED` says "Someone else changed this manifest. It was loaded again, so check it and try again." and
  the manifest is read again.
- Q: What does "last edit and editor" show? → A: "Version <n>, changed <local time> by <email>" (`system` reads "the
  CMS" for manifests the CMS made itself). The API gives no history of versions; none is shown.
- Q: The cross-check notice? → A: When at least one game's check is short or couldn't run: "<n> game(s) need library
  assets this language doesn't have, or couldn't be checked." with a link "See the language assets" to S25 for the
  manifest's language. It informs only (R-28).
- Q: What happens to the 409 `VERSION_IS_PINNED` on Content versions? → A: The delete stops and an error toast names
  the manifests that pin it: "<label> v<n> can't be deleted: the manifest(s) <names> pin it. Move their pins on
  Manifests first." No "Delete anyway": `force` does not skip it.
- Q: Contributors? → A: They see the list and every manifest with the same data, and the muted line "Contributors have
  read-only access to manifests."; no select, "Add game" or "Remove" is rendered.

### Analysis (speckit-analyze, 2026-12-18)

- Coverage: FR-001 and FR-002 → T002, T003; FR-003 → T004; FR-004 to FR-006 → T005; FR-007 → T006; FR-008 → T007;
  FR-009 → T008; FR-010 → T009; FR-011 → T001; FR-012 → T002 to T008 (states, jest-axe), T003 (a11y sweep). Every
  user story has a task; every task traces to a requirement.
- Gap found and settled: the pin select of a part with nothing pinned (the pinned version is gone). Answer: the select
  shows "Nothing pinned" as its first, unchosen entry and the problem line says the pinned version is gone; choosing a
  version moves the pin as usual.
- Gap found and settled: the content versions list cannot say whether a version is ready. Answer: every uploaded
  version is offered; the API refuses one not stored yet (422 `PACK_NOT_READY`) and its message is shown.
- Consistency: "ships" (not "visible") in the page's words; the plan, the tasks and the data model use the same fields.
  No constitution conflict. No question left for a person.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the manifests (Priority: P1)

Anyone signed in opens Manifests from the Release group and sees every manifest: its name, language, purpose,
version, how many of its games ship and how many have problems, and when and by whom it was last changed.

**Why this priority**: seeing manifests is half of the person's priority.

**Independent Test**: open `/manifests` as a contributor with the mock data.

**Acceptance Scenarios**:

1. **Given** the manifests, **When** the page opens, **Then** a table lists each with its name (a link to it), language,
   purpose, version, "<shipping> of <games> ship" (and "<n> with problems"), and last change.
2. **Given** no manifest, **When** the page opens, **Then** it says there are none yet and where they come from.
3. **Given** the list fails to load, **When** the page shows, **Then** the reason shows with "Try again".

---

### User Story 2 - See one manifest's games and pins (Priority: P1)

Anyone signed in opens a manifest and sees its header (name, language, purpose, version, last change), whether it is
published, its games in order with each part's pinned version, a "newer version available" mark where there is one,
whether each game ships and why not, and each game's asset check.

**Why this priority**: the pins are what staff need to see before moving one.

**Independent Test**: open a language manifest of the mock; compare each row with the API answer.

**Acceptance Scenarios**:

1. **Given** a manifest, **When** it opens, **Then** the header shows its name, language, purpose, "Version <n>" and
   the last change, and a language manifest says the next Publish ships it while another says it is not published.
2. **Given** its games, **When** it opens, **Then** each row shows the position, the title and key, "Off" when switched
   off, each part with "v<n>" pinned (and "not ready" when its pack is not stored yet), "Newer version available:
   v<n>" where the API says so, whether it ships with each problem in words, and the asset check.
3. **Given** a game's check is short or couldn't run, **When** it opens, **Then** a notice counts those games and links
   to the language assets.
4. **Given** a manifest with no games, **When** it opens, **Then** it says so.
5. **Given** an unknown manifest id, **When** it opens, **Then** it says the manifest doesn't exist, with a link to
   all manifests.

---

### User Story 3 - Move a pin (Priority: P1)

An editor chooses another uploaded version of a game's part, confirms, and the manifest shows the new pin and its
new version number.

**Why this priority**: the person's stated priority.

**Independent Test**: as an editor, move a language pack pin from its version to an older one, confirm, and check the
row and the version.

**Acceptance Scenarios**:

1. **Given** an editor and a part with several versions, **When** they choose another version and confirm, **Then** the
   pin moves, the row shows it and the manifest's version goes up by one.
2. **Given** the confirmation, **When** they cancel, **Then** nothing changes and the select shows the pinned version.
3. **Given** the API refuses the version, **When** it answers, **Then** its message shows and the pin stays.
4. **Given** someone else changed the manifest, **When** the API answers 409 `MANIFEST_CHANGED`, **Then** the page says
   so and reads the manifest again.

---

### User Story 4 - Add and remove games (Priority: P2)

An editor adds a game the language has but the manifest doesn't list, and removes a game after confirming.

**Why this priority**: completes the editor's tools the issue lists; less urgent than pins.

**Acceptance Scenarios**:

1. **Given** games available to add, **When** an editor picks one and presses "Add game", **Then** it appears at the end
   with its pins.
2. **Given** no game available, **When** the page shows, **Then** the add control says there is none to add.
3. **Given** a game, **When** an editor presses "Remove" and confirms, **Then** it leaves the list; on cancel nothing
   changes.

---

### User Story 5 - Read only for contributors (Priority: P1)

A contributor sees the same list and manifests with no control that changes anything.

**Acceptance Scenarios**:

1. **Given** a contributor, **When** a manifest opens, **Then** there is no version select, "Add game" or "Remove", and
   the page says contributors have read-only access.

---

### User Story 6 - A pinned version can't be deleted (Priority: P2)

On Content versions, deleting a version a manifest pins says which manifests pin it and what to do.

**Acceptance Scenarios**:

1. **Given** an editor deletes a pinned version and confirms, **When** the API answers 409 `VERSION_IS_PINNED`,
   **Then** an error toast names the manifests and says to move their pins first, and the version stays listed.

### Edge Cases

- The manifest fails to load (other than 404): the reason with "Try again".
- A pinned version is gone: the part says "Nothing pinned" and the problem line says the pinned version is gone.
- The content versions list fails to load for an editor: the manifest still shows; the selects are replaced by the
  pinned version as text and a line says versions couldn't be loaded, with "Try again".
- A write while another runs: ignored (one write at a time).
- An unknown problem code: "Can't be shipped (<code>)".

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A menu item "Manifests" in the Release group, above "Publish", for every role; current on `/manifests`
  and every address under it; the breadcrumb is "Release › Manifests". `/manifests/*` no longer redirects.
- **FR-002**: `/manifests` lists every manifest the API returns, in its order (US1), with loading, error with "Try
  again", and empty states.
- **FR-003**: `/manifests/:id` shows the manifest's header, published-or-not line, and games with their pins, newer
  versions, problems, shipping state and asset checks (US2), with loading, error with "Try again", empty, and not-found
  states.
- **FR-004**: Editors move a part's pin through a version select and a confirmation; the manifest is answered again
  and shown (US3).
- **FR-005**: The versions offered are the uploaded versions of that part, newest first; the pinned one is selected.
- **FR-006**: Every write sends the shown version; 409 `MANIFEST_CHANGED` reads the manifest again with a message;
  other refusals show the API's message.
- **FR-007**: Editors add a game from the available games (US4).
- **FR-008**: Editors remove a game after a destructive confirmation (US4).
- **FR-009**: Contributors see everything read only (US5).
- **FR-010**: Content versions says, for 409 `VERSION_IS_PINNED`, which manifests pin the version (US6).
- **FR-011**: A client `CmsApi.gameManifests` (list, get with checks, add, remove, pin) decodes the API's answers; the
  mock keeps manifests made from each language's app list and refuses deleting a pinned version as the API does.
- **FR-012**: The section is lazy, uses the shared building blocks and theme tokens only, and has zero jest-axe
  violations for every role.

### Key Entities

- **Manifest summary**: id, purpose, language, name, description, version, games, shipping and problem counts,
  created and changed (who, when).
- **Manifest**: the summary, its games (entries) and the games available to add.
- **Entry**: game key, engine, book, position, title, on/off, parts (pinned, newest, newer available), problems,
  ships, asset check.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A person finds any language's pinned version of a game's part in at most two clicks from the menu.
- **SC-002**: An editor moves a pin in one choice and one confirmation, and sees the new pin without reloading.
- **SC-003**: Every state (loading, error, empty, not found, read only) says what is happening in words.
- **SC-004**: Zero accessibility violations on both pages for every role; start-up JavaScript stays within its budget.

## Assumptions

- The API's `develop` (#121) is what the page talks to; the API releases before this web change (AGENTS.md §1).
- One manifest per language today; the page lists whatever the API returns, other purposes included.
- The content versions list (`GET /api/content-items`) is read once per manifest page for editors.
