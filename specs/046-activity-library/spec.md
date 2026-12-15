# Feature Specification: Activity library page

**Feature Branch**: `046-activity-library` (from `origin/develop` at `0e27d89`)

**Created**: 2026-12-11

**Status**: Ready (clarified)

**Input**: Git Issue #46 "F6 · Activity library page": one page shows every game in three tiers (engine, book, language)
with its versions, settings and requirements, using the merged read-only `/api/activity-library` routes. Everyone
signed in can see it; changes stay on the existing editor-only pages. Parts: client namespace and mock, tree and
detail page, menu entry. Decided 11 Dec 2026 (George): this page takes over the requirements screens (the API already
returns each engine's requirements and library check); #75 retires the trial screens afterwards.

**Issue**: #46 in curiouslearning/cl-cms-express-api; the folder number matches it. Roadmap feature F6 (Milestone
"Release (Manifest v2)").

**Requirements touched**: R-21 (the activity library tree, now with a web screen); R-02 (a new menu item for every
role); R-17, R-19 (engine settings and versions shown read-only); R-26, R-27, R-28 (the requirements list in force and
the library check shown per tier). The API side (`specs/041-activity-library` in the API repo, `docs/openapi.yaml`
operations `getActivityLibrary`, `getActivityLibraryEngine`, `getActivityLibraryLanguage`) is merged and does not
change.

## Scope

Front end only. A new page, **Activity library** (`/activity-library`), in the sidebar's "Games" group, with its API
client (`CmsApi.activityLibrary`, three reads) and a mock that builds the same answers from the mock's data. The page
reads only: settings, notes, versions and requirements are changed on the pages that already do it (Content versions,
Upload content, the requirements screens). The trial requirements screens (`/inventory/requirements…`) stay as they
are; issue #75 retires them.

## Words used in this spec

- **Activity**: a game. Its **engine** is the top tier. A **game** has languages directly under it; a **book player**
  (an engine with a core level) has **books**, and each book has its languages.
- **Tier**: one level of the tree (engine, book, language) with its uploaded **versions**; the **newest** version is
  the one the next Publish uses.
- **Requirements list in force**: the engine's active list (or its built-in draft) and a book's own active list.
- **Library check**: what the activity needs from a language's library against what the library has, per rule.

## Clarifications

### Session 2026-12-11

Answered by the implementing agent from the issue, the API contract and the living specs (no human stop, as the
workflow allows); each answer is an assumption a reviewer can overturn.

- Q: Where does the page go in the menu, and what is it called? → A: "Activity library", the first item of the
  "Games" group, route `/activity-library`, for every role (the issue: "everyone signed in can see it").
- Q: How is the three-tier tree laid out? → A: a list of engines, each with its books (book player) or languages
  (game), each book with its languages, beside a detail panel for the picked node. The pick is kept in the address
  (`?engine=`, `&book=`, `&language=`) so a link or a reload opens the same node.
- Q: Does the page take over the requirements screens entirely (editing, versions, dry run)? → A: No. It shows the
  list in force (source, revision, rule count) for the engine and each book, and the library check for a language
  tier, with a link to the existing requirement versions screen. Editing stays on the trial screens until #75
  decides; nothing is deleted here.
- Q: Does the page change anything? → A: No. Every role sees the same read-only page; for changes it links to
  Content versions (settings, notes, versions).
- Q: Does the top bar keep its language picker on this page? → A: Yes; the page is not language-scoped, and picking a
  language tier does not change the current language.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See every game in three tiers (Priority: P1)

Anyone signed in opens "Activity library" from the menu and sees every engine with its books and languages, each
with how many versions it has and which version the next Publish uses.

**Why this priority**: the overview is what the issue asks for; every other story starts from it.

**Independent Test**: open the page as a contributor; check the engines, their books and languages, and the counts.

**Acceptance Scenarios**:

1. **Given** engines with uploads, **When** the page opens, **Then** every engine shows by title with its kind ("Game"
   or "Book player"), its version count and newest version; a game lists its languages, a book player its books,
   each book its languages, all with their counts.
2. **Given** a reserved engine or book with no upload and no record, **When** the page shows, **Then** it is listed as
   "Not set up" with "No versions".
3. **Given** nothing uploaded or reserved, **When** the page opens, **Then** it says so.
4. **Given** the list fails to load, **When** the page shows, **Then** the reason and a "Try again" button show, and
   trying again loads it.

---

### User Story 2 - An engine's settings, versions and requirements (Priority: P1)

Picking an engine shows its settings, every engine version and the requirements list in force.

**Why this priority**: settings and requirements are the "what does this game need" half of the issue.

**Independent Test**: pick an engine with an active list; check settings, versions and the list summary.

**Acceptance Scenarios**:

1. **Given** an initialized engine, **When** it is picked, **Then** the panel shows its orientation, user type, offline
   play and URL template, every version newest first (notes, size, uploaded when and by whom) with the newest marked,
   and the requirements list in force ("Version 2, saved by an admin, 4 rules" or "Built-in draft, 3 rules").
2. **Given** an engine without a list in force, **When** it is picked, **Then** the panel says it has no requirements
   list in use.
3. **Given** an engine that is only reserved, **When** it is picked, **Then** the panel says its settings are set on its
   first upload.
4. **Given** an engine in the address that the API doesn't know, **When** the page opens, **Then** the panel says it
   isn't in the activity library.

---

### User Story 3 - A book's versions and its own requirements (Priority: P2)

Picking a book shows its core versions and the book's own requirements list, which applies on top of the engine's.

**Why this priority**: book players are a minority, but their books carry their own lists.

**Independent Test**: pick a book of a book player; check its versions and list summary.

**Acceptance Scenarios**:

1. **Given** a book with core versions and its own list, **When** it is picked, **Then** the panel shows the versions
   newest first and "Version 1, … rules", noting it applies on top of the game's list.
2. **Given** a book without its own list, **When** it is picked, **Then** the panel says only the game's list applies.

---

### User Story 4 - A language tier, its app and its library check (Priority: P1)

Picking a language under a game or a book shows its versions, the language's app for that activity (state, whether
the next Publish ships it, its problems) and the library check per rule, with the failing items.

**Why this priority**: the library check is what this page takes over from the requirements screens.

**Independent Test**: pick a language tier whose activity has a list; check versions, app and the check table.

**Acceptance Scenarios**:

1. **Given** a language tier, **When** it is picked, **Then** the panel shows its versions newest first, the app's
   title and state and whether the next Publish ships it (and why not, when it doesn't).
2. **Given** a list in force, **When** the tier is picked, **Then** a table shows per rule: needed, matching, passing,
   short and status; failing items open behind a toggle named after the rule.
3. **Given** no list in force, **When** the tier is picked, **Then** the panel says nothing is checked.
4. **Given** the language isn't in the languages list, or has no app for the activity, **When** the tier is picked,
   **Then** the panel says there is no check.
5. **Given** the check couldn't run, **When** the tier is picked, **Then** the panel says so with the API's reason.

### Edge Cases

- A tier with no version (a reserved book): "No versions"; picking a language tier the API answers 404 for says it
  has no versions.
- A detail fails to load: the panel shows the reason and "Try again"; the tree stays.
- A language with no display name (not in the languages list): its code shows instead.
- A session that ends while the page is open: the shared session handling returns the person to sign-in.
- Unknown values the API may add (an app problem code): shown generically, never breaking the page.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The menu MUST offer "Activity library" (`/activity-library`) in the "Games" group to every signed-in
  role; the breadcrumb and the page heading use that label.
- **FR-002**: The page MUST show every engine from the activity library read, in the API's order, with its kind,
  "Not set up" when it has no record, its version count and newest version; a game's languages and a book player's
  books (and each book's languages) MUST show under it with the same counts.
- **FR-003**: Picking a node MUST show its detail beside the tree and keep the pick in the address; opening an
  address with a pick MUST show that node.
- **FR-004**: An engine's detail MUST show its settings (or that it isn't set up), its versions newest first with the
  newest marked as the one the next Publish uses, and its requirements list in force or that there is none.
- **FR-005**: A book's detail MUST show its core versions and its own requirements list or that only the game's list
  applies.
- **FR-006**: A language tier's detail MUST show its versions, its app (title, state, whether the next Publish ships
  it, problems) or that it has none, and the library check (per rule counts and status, failing items behind a
  toggle; or why there is none: no list, no check, check failed).
- **FR-007**: The page MUST NOT offer any change; it MUST link to the pages that make changes (Content versions; the
  requirement versions screen for a list).
- **FR-008**: Load failures of the tree and of a detail MUST show the reason with a "Try again" that loads it again.
- **FR-009**: The client MUST read `GET /api/activity-library`, `GET /api/activity-library/{engine}` and
  `GET /api/activity-library/{engine}/languages/{code}?book=` and check each answer's shape; an unknown app problem
  code MUST be kept, not rejected.
- **FR-010**: The mock MUST answer the same three reads from its own engines, books, uploads, requirement lists and
  language apps, with 404 where the API gives it.
- **FR-011**: The page MUST be loaded on demand (not in the start-up bundle) and pass the automated accessibility
  check with zero violations.
- **FR-012**: The trial requirements screens MUST keep working unchanged.

### Key Entities

- **Activity library**: the engines, in order.
- **Engine**: slug, title, kind, set up or not, its tier summary, its books or languages; in detail also settings,
  versions and the list in force.
- **Book**: slug, title, set up or not, tier summary, languages; in detail also versions and its own list.
- **Language tier**: language code and name, tier summary; in detail its versions, app and library check.
- **Tier version**: number, notes, size, file count, uploaded when and by whom.
- **Requirements summary**: source, revision, rule count.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From the menu, a person sees any game's newest version and requirements list in at most two clicks.
- **SC-002**: A language tier's library check is visible in at most three clicks from the menu, without opening the
  requirements screens.
- **SC-003**: Every role sees the page; no role sees a control that changes data on it.
- **SC-004**: The automated accessibility check reports zero violations on the page, with a node of each tier picked.
- **SC-005**: The start-up bundle stays within its budget (the page is loaded on first visit).

## Assumptions

- The API routes and their shapes are those of the API's `docs/openapi.yaml` on its `main`; they do not change here.
- The mock has no built-in draft lists and no real library matching: its check counts no matching item, as the
  mock's requirements check already does.
- Requirement list editing, versions and dry runs stay on the trial screens until issue #75.
- The page does not filter or search the tree; the number of engines is small (tens).
