# Feature Specification: Requirements screens: tests, accessibility and where they live

**Feature Branch**: `075-requirements-screens` (from `origin/develop` at `6be477e`)

**Created**: 2026-12-14

**Status**: Ready (clarified; review changes of 2026-12-15 added, US6); one product question open (see "Open product question")

**Input**: Git Issue #75 "Requirements screens: tests, accessibility and where they live". The requirements screens
had no tests, were missing from the accessibility check, and still said "POC for CLT-129". Decided 11 Dec 2026
(George, product owner): the requirements views are folded into the activity library page (#46, merged into
`develop`) and the trial screens are retired, with their client calls and the "POC for CLT-129" text. Parts left:
"Remove the trial screens, their client calls and the "POC for CLT-129" text once #46 lands" and "Tests and
accessibility checks for the requirements views on the new page".

**Issue**: #75 in curiouslearning/cl-cms-express-api; the folder number matches it. Depends on #46 (merged).

**Requirements touched**: R-26, R-27 (the issue's), R-28 (the Language assets screen), R-46 and R-02 (accessibility
and role checks of the screens that stay).

## What the activity library already shows, and what the trial screens do

Established from the code on `develop` at `6be477e` before planning.

| Capability | Trial screen | Activity library (S34) |
|---|---|---|
| A game's list in force (version, source, rule count) | S22 (as "Game list: …" above a check) | Yes, engine detail |
| A book's own list in force, on top of the game's | S22 | Yes, book detail |
| Check one language against a game's or a book's lists, per rule (needed, matching, passing, short, status, failing items) | S22 (`GET …/check`, any language in the languages list) | Yes, language tier "Library check" (for a language that has versions of that game or book); since the review of 2026-12-15 also any pickable language (US6) |
| Which list each rule came from ("From": game or book, "replaces") | S22 | No |
| A notice that a ZIP brought a version waiting for activation | S22, S23 | No |
| Every saved version of a list, its rules, the change log | S23 | No (links to S23 "Requirement versions") |
| Activate a version (admin) | S23 | No (S34 changes nothing, AC4) |
| Write or edit a list, dry run, download as JSON, import a file (admin) | S24 | No |
| A language's asset set across its published apps, download size, asset list | S25 | No (one app's check only) |

S24 (`RequirementsBuilderPage`) is one of the trial screens (route `/inventory/requirements/:engine/edit`), not a
separate kept screen. Its spec and accessibility fix of 14 Dec (PR #31, Git Issue #77) cover it as it is; nothing
decided its future.

## Scope

**Settled, done here**

- S22 "Asset requirements" (`/inventory/requirements`, the page that said "POC for CLT-129") is superseded by the
  activity library's tiers and is removed, with its helpers and their tests, and the "Asset requirements" button on
  Content versions (S20). Its address redirects to the activity library.
- The check of a language against a game's or a book's lists stays possible for any pickable language, also one with
  no versions of that game (US6, the decision of 2026-12-15): on the activity library, read only, for every role. Its
  client call (`requirements.check`), removed at first, is restored for it.
- The requirements screens that stay (S23, S24, S25) get tests and are in the route-level accessibility check with
  zero violations, and no longer link back to the removed page.
- The untested part of the requirements HTTP client is tested.

**Not settled, left as it is** (see "Open product question"): where list versions and activation (S23), editing,
dry run, download and import (S24), and a language's asset set (S25) live once the trial screens are retired. They
keep their routes and behaviour.

## Clarifications

### Session 2026-12-14

Answered by the implementing agent from the issue, the code and the living specs (no human stop, as the workflow
allows); each answer is an assumption a reviewer can overturn.

- Q: Which are "the four trial requirements screens"? → A: S22 Asset requirements, S23 Requirement versions, S24 Edit
  requirements and S25 Language assets: the four requirements screens outside the menu (UISPEC §6.1), all under
  `/inventory/requirements`. The issue's "no tests, not in the accessibility check" was true of S22 to S24; S25 has
  had both since CLT-130.
- Q: Which of them does the activity library supersede outright? → A: S22 only. Its check is the activity library's
  language-tier check, its lists in force are on the engine and book details, and its links to the versions and the
  editor are reachable from the activity library (S34 → S23 → S24). S23, S24 and S25 do things S34 does not, and S34
  is read only by its own acceptance criterion (AC4), so moving them is a product decision.
- Q: What happens to the old `/inventory/requirements` address? → A: It redirects to `/activity-library`, keeping
  `engine`, `book` and `language` from the old query, and replaces the history entry, as the other retired pages do
  (UISPEC §6.2).
- Q: Where do "Back to results" on S23 and S24 go, now that the results page is gone? → A: A link "Back to the activity library"
  to the game's or the book's node on S34 (`/activity-library?engine=…&book=…`), where S23 is linked from.
- Q: How is S25 reached once S22 (its only way in) is gone? → A: From a language tier on S34: a link
  "<name>'s language assets" (to `/inventory/requirements/language-assets?language=<code>`) under the library check.
  S25's own link "Asset requirements" becomes "Back to the activity library".
- Q: Does Content versions keep a button to the requirements? → A: No. Its "Asset requirements" button is removed;
  the activity library is in the menu and links to the screens that stay.
- Q: The S22 check could check any language in the languages list; S34 checks a language only where it has versions
  of that game or book. Is that loss acceptable? → A: No. Superseded by the decision below (Session 2026-12-15): the
  agent's first answer here ("yes, the narrowing is acceptable") was its own, not the product owner's, and is
  withdrawn.
- Q: What happens to "POC" wording elsewhere? → A: The page text "POC for CLT-129" goes with S22. Code comments that
  call the screens that stay a POC are reworded where this change touches the file; they stay "trial" screens in the
  living documents until the open question is answered.
- Q: What does "the accessibility check" cover for the screens that stay? → A: `src/app/a11y.spec.tsx`: S23 for each
  role, S24 for an admin (and its not-authorized screen for a user), S25 for each role (already there); plus a
  jest-axe case in each screen's own spec with its versions, rules and confirmation open.
- Q: Who sees the new "<name>'s language assets" link on a language tier, and when? → A: Every role, on every
  language tier whose details load (Language assets is open to every role and informs only); not when the details
  fail or name nothing.
- Q: The sidebar's menu item is also named "Activity library"; may the screens' own link share the name? → A: No: two
  links with one name and different targets are ambiguous to a screen reader (and to tests). The screens' links are
  named "Back to the activity library" (found while implementing T003).

### Session 2026-12-15

The independent review of PR #34 asked for changes. **Decision (George Dzavashvili, in chat, 2026-12-15): keep a check
path.** A person preparing a new language (for example `zu` for Feed the Monster) must again be able to see in the web
app, whatever their role, what the game requires from that language's library and what is missing. The Asset
requirements page stays retired. Answered by the implementing agent within that decision:

- Q: Where does the check live? → A: On the activity library, read only (S34's "no control that changes data" holds:
  a check reads). A game's and a book's details get a part "Check a language" with a select of the pickable
  languages; choosing one opens that language's node (`?engine=&book=&language=`). Where the node has no versions it
  says so ("No “zu” versions for this game.") and then shows the "Library check" from `GET …/check`. A tier whose
  language has no app (so no per-app check) shows the same check in place of "No check".
- Q: Which languages are offered? → A: The pickable languages (`loadPickableLanguages`), the one set every language
  picker in the app offers and the set S22 offered. Not a new product choice.
- Q: What does an old link with only `language` open? → A: Language assets for that language. The old page fell
  back to the first game in its list for such a link, an arbitrary pick rather than one the link named (corrected after
  the second review: the first answer said there was no game to check against). Language assets is the
  language-wide view of the checks (each published app's) and points to "Check a language" on the activity library.
  With `engine` the old link opens that node, and so lands on the check it used to show.
- Q: Where does Language assets' "Back to the activity library" lead? → A: To the node the person came from: the link
  from a tier carries `engine` and `book`, so back opens that language's node (for the language picked on Language
  assets at the time). Without `engine`, the activity library with nothing picked.

### Analyze, 2026-12-14

`/speckit-analyze` over spec.md, plan.md and tasks.md found no critical issue and full coverage (FR-001 to FR-011
and SC-001 to SC-004 each have a task). Its findings, answered by the implementing agent:

- Q: US1 AC4 ("no page says POC for CLT-129") had no test of its own. → A: T006 deletes the only page with the text
  and its redirect spec checks that the landing page does not show it; a search of `src/` for the text is part of the
  task's check.
- Q: T006 named `REQUIREMENTS_PATH`, which Language assets' path still uses. → A: Only `uploadedBooks` (and its
  cases) goes; `REQUIREMENTS_PATH` stays. tasks.md reworded.
- Q: Do tests of existing behaviour (T001, T002, T008) break test-first? → A: No: research.md R5. They cannot fail
  against code that already behaves so; each new case is run once against a wrong expectation while written, and the
  commit says so. Tasks that change behaviour (T003 to T007) are red first.

## Open product question

Where do these capabilities live once the trial requirements screens are retired? The issue and the specs do not
say; R-26 requires an admin to save, activate, see the log of, dry-run and import a requirements list, and R-28 to
see a language's asset set:

- S23: every version of a list, its rules, the change log, and activating a version (admin).
- S24: writing or editing a list, dry run, download as JSON, importing a file (admin).
- S25: a language's asset set across its published apps, the download size and the asset list.

Options: (A) keep them as standing screens reached from the activity library (this change makes that work), dropping
"trial"; (B) move them into the activity library, which then gains admin-only controls (S34's AC4, "no control that
changes data", changes); (C) retire them from the web app and leave list maintenance to ZIP uploads, the API and MCP
(R-26 and R-28 change). Until it is answered they stay at their routes, tested and accessibility-checked.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The superseded Asset requirements page is gone (Priority: P1)

Staff check a language against a game's or a book's requirements on the activity library. The trial page that did
the same thing, with "POC for CLT-129" in its description, is no longer in the app, and nothing links to it.

**Why this priority**: it is what the product owner decided and the issue's first open part.

**Independent Test**: open `/inventory/requirements?engine=…&book=…&language=…`; it lands on the activity library at
that node. Content versions has no "Asset requirements" button.

**Acceptance Scenarios**:

1. **Given** the old address `/inventory/requirements` with `engine`, `book` and `language`, **When** it opens,
   **Then** the activity library opens with the same `engine`, `book` and `language` (so on that language's check),
   and the old address is not left in the history.
2. **Given** the old address without a query, **When** it opens, **Then** the activity library opens with nothing
   picked.
3. **Given** any role on Content versions, **When** the page shows, **Then** there is no "Asset requirements" button.
4. **Given** the app, **When** any page shows, **Then** no page says "POC for CLT-129".
5. **Given** the old address with only `language`, **When** it opens, **Then** Language assets opens for that
   language, with no other parameter.

---

### User Story 2 - The requirements screens that stay are reached from the activity library (Priority: P1)

From a game or a book on the activity library, staff open its requirement versions (and admins the editor); from a
language tier they open the language's asset set. Each of those screens leads back to the activity library.

**Why this priority**: without it the screens that stay would link to a page that no longer exists, and Language
assets would have no way in.

**Independent Test**: from S34 open a language's assets; from S23 and S24 follow "Back to the activity library".

**Acceptance Scenarios**:

1. **Given** any role and a language tier picked on the activity library, **When** the details show, **Then** a link
   "<name>'s language assets" opens Language assets for that language.
2. **Given** Requirement versions of a game or a book, **When** the person follows "Back to the activity library", **Then** the
   activity library opens at that game or book.
3. **Given** Edit requirements of a game or a book with nothing edited, **When** the admin follows "Back to the activity library",
   **Then** the activity library opens at that game or book; with unsaved edits it asks "Discard your changes?" first.
4. **Given** Language assets reached from a language tier, **When** the person follows "Back to the activity library",
   **Then** the activity library opens at that game or book and language; reached without a game, it opens with
   nothing picked.

---

### User Story 3 - Requirement versions is tested (Priority: P1)

Staff see every saved version of a game's or a book's list, its rules and the change log; admins activate a version
after a confirmation.

**Why this priority**: the screen had no tests at all; it is the one the activity library and uploads link to.

**Independent Test**: render the screen against the mock with saved versions; check the table, the log, showing rules
and activating.

**Acceptance Scenarios**:

1. **Given** a list with saved versions, **When** the screen opens, **Then** a table shows each version (newest first)
   with the active one marked, where it came from, its note ("none" when empty), its rule count, when and by whom.
2. **Given** a version, **When** the person presses "Show rules", **Then** its rules show and the button says "Hide
   rules" (`aria-expanded` true); pressing it again hides them.
3. **Given** an admin and a version that isn't active, **When** they press "Activate" and confirm, **Then** the
   version becomes the active one, a toast says "Version <n> is now active" and the change log has the activation;
   cancelling changes nothing.
4. **Given** a user or a contributor, **When** the screen shows, **Then** there is no "Activate" and no "Edit list".
5. **Given** a version from an uploaded ZIP newer than the active one, **When** the screen shows, **Then** a note says
   it isn't used yet ("Activate it below…" for admins, "An admin can activate it." for others).
6. **Given** a list with no versions, **When** the screen shows, **Then** it says "No versions saved yet." and the
   change log says "Nothing yet."
7. **Given** the versions fail to load, **When** the screen shows, **Then** the API's message shows.
8. **Given** a book's list (`?book=`), **When** the screen opens, **Then** the description names the book of the game.

---

### User Story 4 - Every requirements screen that stays passes the accessibility check (Priority: P1)

Requirement versions, Edit requirements and Language assets have zero automated accessibility violations for the roles
that can open them, in the app-wide check as well as in their own specs.

**Why this priority**: the issue's "missing from the accessibility check"; R-46 asks for zero violations per page and
role.

**Independent Test**: run `src/app/a11y.spec.tsx` and the screens' specs.

**Acceptance Scenarios**:

1. **Given** each role, **When** Requirement versions and Language assets open, **Then** axe finds no violations.
2. **Given** an admin, **When** Edit requirements opens, **Then** axe finds no violations; **given** a user, the
   not-authorized screen at its address has none.
3. **Given** Requirement versions with rules shown and the activation confirmation open, **When** axe runs, **Then**
   it finds no violations.

---

### User Story 5 - The requirements HTTP client is tested (Priority: P2)

The client's requirements calls read the API's answers as the contract gives them and refuse answers that don't fit.

**Why this priority**: the issue's "`http/requirements.ts` is mostly untested"; a wrong decoder would break the
screens that stay.

**Independent Test**: run `src/shared/api/http/requirements.spec.ts` against a fake server.

**Acceptance Scenarios**:

1. **Given** the API's answers, **When** the client reads a list, its versions, one version, the log, saves,
   activates, dry-runs and imports, **Then** each resolves to the decoded answer, on the right method and path, with
   the right body.
2. **Given** a book's scope, **When** a call is made, **Then** its path is `/api/requirements/<engine>/cores/<book>…`,
   both slugs encoded.
3. **Given** an answer with an unknown source, validation type or log action, **When** it is read, **Then** the call
   fails.

### User Story 6 - Check any language against a game's requirements (Priority: P1)

Someone preparing a new language for a game, with no versions of the game in that language yet, sees on the activity
library what the game (and the book) requires from the language's library and what is missing. Every role; read only.

**Why this priority**: R-27; the decision of 2026-12-15. Without it the retirement of S22 removed a capability staff
use.

**Independent Test**: on the activity library pick Feed the Monster, choose a language with no versions of it under
"Check a language", and read the library check.

**Acceptance Scenarios**:

1. **Given** any role and a game (or a book) picked, **When** the details show, **Then** a "Check a language" select
   offers the pickable languages, and choosing one opens that language's node.
2. **Given** a language with no versions of the game, **When** its node opens, **Then** it says there are no versions
   for that language and shows the library check from the game's (and the book's) lists in force, per rule.
3. **Given** a tier whose language has no app for the game, **When** it opens, **Then** it shows the same check.
4. **Given** no list in force, **When** the check shows, **Then** it says nothing is checked; **given** a language
   the API does not know, it says there is no check; **given** another failure, it offers "Try again".
5. **Given** the check shown, **When** axe runs, **Then** it finds no violations; the node has no control that
   changes data.

### Edge Cases

- An old link to `/inventory/requirements/` with unknown or partial parameters: the activity library handles them as
  it does its own address (a language without an engine picks nothing).
- `/inventory/requirements/language-assets`, `/:engine/versions` and `/:engine/edit` keep working; only the index
  route goes.
- A language without versions of a game is checked from its node (US6); a language not in the languages list has no
  check (the API's 404), said as such.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST NOT have the "Asset requirements" page (S22) or any text "POC for CLT-129".
- **FR-002**: The address `/inventory/requirements` MUST redirect to `/activity-library` with its `engine`, `book` and
  `language` parameters, replacing the history entry; with only `language`, to Language assets for that language.
- **FR-003**: Content versions MUST NOT show an "Asset requirements" button.
- **FR-004**: The client MUST NOT keep helpers only the removed page used; their tests go with them.
  `requirements.check` is kept (restored on 2026-12-15) for the check path (FR-012).
- **FR-005**: A language tier on the activity library MUST link to Language assets for that language.
- **FR-006**: Requirement versions and Edit requirements MUST link "Back to the activity library" to their game's or book's node
  instead of "Back to results"; Edit requirements keeps asking before it leaves unsaved edits.
- **FR-007**: Language assets MUST link "Back to the activity library" instead of "Asset requirements", to the node
  the person came from (`engine`, `book` carried on the link from a tier).
- **FR-008**: Requirement versions MUST have a colocated spec covering User Story 3.
- **FR-009**: `src/app/a11y.spec.tsx` MUST check Requirement versions for every role and Edit requirements for an
  admin (and its not-authorized screen for a user), with zero violations; Language assets stays checked.
- **FR-010**: The requirements HTTP client's calls MUST each be tested for method, path, body and decoding.
- **FR-011**: The living documents MUST describe the result: S22 removed (heading kept with a note), the redirect, the
  new links, the screens that stay, the open question, and the test counts.
- **FR-012**: The activity library MUST let any role check any pickable language against a game's or a book's lists
  in force, also one with no versions of it (User Story 6), with no control that changes data.
- **FR-013**: The editor's dry run MUST have a test (the review of 2026-12-15).

### Key Entities

- **Requirements list**: a game's (engine's) or a book's numbered versions of rules; one version is active.
- **Library check**: what a language's library has against the lists in force, per rule.
- **Language asset set**: the library items a language's published apps need, with sizes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: No page of the app shows "POC for CLT-129", and no link leads to the removed page.
- **SC-002**: Every requirements screen that stays is opened by the app-wide accessibility check for each role that may
  open it, with zero violations.
- **SC-003**: Every acceptance scenario above has at least one automated test.
- **SC-004**: The gate (`npm run verify`: lint, typecheck, tests with at least 80% coverage, build, size) passes at
  every commit, and the start-up bundle stays within its 150 kB budget.

## Assumptions

- The API's requirements routes do not change; the web client calls `GET /api/requirements/…/check` from the
  activity library (US6).
- The activity library's check is the API's per-app check (`ActivityLangDetail.library`), which the product owner
  treats as the folded-in S22 view.
- The mock has no requirement versions in its seed; tests save versions through the mock API first.
- The open product question does not block this change: the screens that stay are left at their routes.
