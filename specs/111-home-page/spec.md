# Feature Specification: Home page, what needs attention

**Feature Branch**: `111-home-page` (from `origin/develop` at `371f98e`)

**Created**: 2026-12-16

**Status**: Ready (clarified)

**Input**: Git Issue #111 "Home page: what needs attention": a person who signs in sees at once what needs attention
across the language library, games and the next publish, and can go straight to the page that fixes it. New page
"Home" at `/`, first item in the menu, every role; `/` opens Home instead of redirecting to the languages list. Read
only. States: loading, error with "Try again", and empty when there are no languages. Decided 16 Dec 2026: one summary
endpoint serves the page from the start (`GET /api/home/summary`, merged in the API by pull request #126).

**Issue**: #111 in curiouslearning/cl-cms-express-api; the folder number matches it. Roadmap Stage 4, feature F24
(Milestone "Release (Manifest v2)"). This folder is the web half; the API half is the API's `specs/111-home-summary`.

**Requirements touched**: R-51 (new in the API's PRD: what needs attention, in one read; this change gives it its web
screen); R-02 (a new menu item for every role); R-46 (the page's loading, failure and accessibility). The page also
shows, read only, figures that belong to R-07 (language status), R-13 (library summary), R-28 (library checks), R-29
(app problems), R-33 (publish preview), R-34 (live revision) and R-48 (UI text audit); none of those changes.

## Scope

Front end only. A new page, **Home** (`/`), at the top of the sidebar above the groups, with its API client
(`CmsApi.home`, one read) and a mock that builds the same answer from the mock's own data. The page reads only:
every action happens on the page a link opens. Out of scope (the issue): the "manifest failing its cross-check" row
(waits for the Manifests page, #116), review assignments, AI first-pass flags and AI publish requests (#40, #42, #62).

## Words used in this spec

- **Summary**: the one answer the page reads: counts, what needs attention, the publish state and one row per
  language that is not retired.
- **In setup**: a language whose status is `draft` (the languages list's wording).
- **Can't be published**: an app switched on in an Active language that has at least one problem (a missing engine,
  book or icon, a pack not ready, engine settings to fix).
- **Short library check**: a visible app whose library check is short of what its game needs (`blocking`), or whose
  check could not run (`check-failed`).
- **Failed part**: a part of one language's row the server could not read (its library, or its checks); the rest of
  the page is still answered.

## Clarifications

### Session 2026-12-16

Answered by the implementing agent from the issue, the API contract (DEVSPEC section 38, `HomeSummary`), the design
canvas "CL CMS UI" (screen "Home") and the living specs, with no human stop, as the workflow allows; each answer is an
assumption a reviewer can overturn.

- Q: Where does "Home" sit in the menu, and what does the breadcrumb show on it? → A: As on the canvas: a single item
  above the groups, with no group label, first for every role; the breadcrumb is the single crumb "Home".
- Q: Where does each item that needs attention lead? → A: Changes waiting → Publish (`/publish`); an app that can't be
  published → its language's page, Apps tab (`/languages/<code>`); a short or failed library check → that language's
  library checks on Language assets (`/inventory/requirements/language-assets?language=<code>`, which lists every app's
  check; the summary names the app by its app id, not by engine and book, so the activity library can't be addressed
  without parsing the id); UI text → the UI text audit (`/ui-text?tab=audit`). The four counts lead to Languages,
  Library, the UI text audit and Publish (whose preview lists every app that can't be published).
- Q: How are the items listed when there are many? → A: One item per app that can't be published, per short or
  failed check and per language with UI text gaps, in that order after the publish item, in the summary's order, with
  no cap (the summary is already limited to languages in setup or active). The canvas's manifest row is out of scope
  (#116).
- Q: What does a cell say when there is no number to show? → A: In words: a library that couldn't be read →
  "Couldn't be read" (items and audio); checks that couldn't run → "Checks couldn't run"; no library items → "No
  items"; no UI text strings → "No strings"; English → "Source language"; another language the audit leaves out →
  "Not in the audit"; no visible apps to check → "No apps to check". Percentages round down, so only a complete share
  reads 100%.
- Q: What do the header's actions and the counts' links offer to a contributor, who can't upload or publish? → A:
  The same links for every role: "Upload content" and "Go to Publish" open pages every role may open (the menu shows
  both to every role); each page says what the person may do there. Nothing on Home changes data.

- Q: Does "Changes are waiting to be published" show while a publish is running? → A: No (review of PR #38): while
  `publish.running` is set the attention list leaves the waiting item out, as the Publish card already says a publish
  is under way and "waiting" would read as if nobody had started it; it comes back once the run ends.

### Analysis (speckit-analyze, 2026-12-16)

- Coverage: FR-001 → T002 (route) and T003 (menu, breadcrumb); FR-002 and FR-007 → T002; FR-003 → T004; FR-004 →
  T005; FR-005 → T006; FR-006 → T007; FR-008 → T002; FR-009 and FR-010 → T001; FR-011 → T002 (lazy section, a11y
  URL) and T007 (jest-axe on the whole page). Every user story has a task; no task without a requirement.
- Gap found and settled: what the page shows with no languages at all was not said for the Publish card. Answer: the
  empty state replaces the counts, the list, the card and the table (FR-007); the header's links stay.
- Gap found and settled: SC-005 asks for contrast in both schemes, which jsdom can't measure. Answer: the page uses
  only theme tokens whose pairs `theme.spec.tsx` already checks in light and dark (text colours, `status.*` tones,
  `primary.main` links); the readiness bars (`info.main` on `rowDivider`) are decorative, hidden from assistive tech,
  with the percentage beside them as text, so no new pair is needed; the browser check covers both schemes by eye.
- Consistency: "in setup" (the languages list's word for `draft`) is used throughout; the plan, the tasks and the
  data model give the same fields. No constitution conflict (plan, Constitution Check). No question left for a person.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See what needs attention and go fix it (Priority: P1)

Anyone signed in lands on Home and sees, in one list, each thing that needs attention: changes waiting to be
published, apps that can't be published and why, library checks that are short or couldn't run, and languages
missing UI text translations. Each item has a link to the page that fixes it.

**Why this priority**: it is the goal of the issue; every other part of the page supports it.

**Independent Test**: open `/` as a contributor with the mock data; check the list's items and that each link opens
the right page.

**Acceptance Scenarios**:

1. **Given** a publish now would change something, **When** Home opens, **Then** the list has "Changes are waiting to
   be published" with how many languages would be added, changed and dropped, and a link to Publish.
2. **Given** an app switched on in an Active language has problems, **When** Home opens, **Then** the list names the
   language and the app with what is missing and what to do, and links to that language's apps.
3. **Given** a visible app's library check is short or couldn't run, **When** Home opens, **Then** the list names the
   app and the language, says which (short, or couldn't run with the reason), and links to that language's library
   checks on Language assets.
4. **Given** a language has UI text strings missing or out of date, **When** Home opens, **Then** the list says how
   many of each and links to the UI text audit.
5. **Given** nothing needs attention, **When** Home opens, **Then** the list says so in words.

---

### User Story 2 - The four counts (Priority: P1)

Home shows four counts at the top: languages (with how many are active, in setup and retired), library items missing
audio, UI text not yet approved, and apps that can't be published; each opens the page that holds them.

**Why this priority**: the counts are the first thing seen and tell at a glance whether anything is wrong.

**Independent Test**: open Home; compare the four numbers with the summary and follow each link.

**Acceptance Scenarios**:

1. **Given** the summary, **When** Home opens, **Then** the four counts show with a short line under each, and each
   count links to Languages, Library, the UI text audit and Publish.
2. **Given** a language's library could not be read, **When** Home opens, **Then** the missing-audio count says that
   some languages could not be counted.

---

### User Story 3 - The next publish (Priority: P2)

Home shows the live revision (its number, when and by whom it was published, how many languages and apps), a publish
that is running, and one line on what a publish now would do, with a link to the preview.

**Why this priority**: the next publish is the step most of the other items lead to.

**Independent Test**: open Home with and without a live revision, with a running publish and with the preview
unavailable.

**Acceptance Scenarios**:

1. **Given** a live revision, **When** Home opens, **Then** the Publish card shows "Revision <n>", when and by whom
   (the email), and its languages and apps; a rollback says which revision it put back.
2. **Given** nothing was ever published, **When** Home opens, **Then** the card says nothing is live yet.
3. **Given** a publish is running, **When** Home opens, **Then** the card says who started it and when.
4. **Given** the preview, **When** Home opens, **Then** the card says what a publish now would make live and what
   changed, or that there is nothing to publish.
5. **Given** the preview could not be worked out, **When** Home opens, **Then** the card says the preview isn't
   available, with the reason, and the rest of the page still shows.

---

### User Story 4 - Language readiness (Priority: P2)

Home shows a table with one row per language in setup or active: its status, library items, the share of items with
audio, the share of UI text approved, apps published out of its apps, and its library checks.

**Why this priority**: it shows where each language stands, beyond the items that need attention now.

**Independent Test**: open Home; compare each row with the summary, including rows with failed parts.

**Acceptance Scenarios**:

1. **Given** the summary's languages, **When** Home opens, **Then** each row shows the language's name (a link to its
   page) and code, its status, its library items, audio linked as a percentage, UI text approved as a percentage, its
   apps published out of its apps, and its library checks in words.
2. **Given** a language whose library could not be read, **When** Home opens, **Then** its library cells say so in
   words, not a blank or a zero.
3. **Given** a language whose checks could not run, **When** Home opens, **Then** its checks cell says so.
4. **Given** English (the UI text source) or another language the audit leaves out, **When** Home opens, **Then** its
   UI text cell says why there is no percentage.
5. **Given** a language with no library items or no UI text strings yet, **When** Home opens, **Then** the cell says so
   instead of a percentage.

---

### User Story 5 - Home is where the CMS starts (Priority: P1)

Home is the first item in the menu for every role, and `/` opens it, after sign-in too.

**Why this priority**: without the route and the menu item nobody reaches the page.

**Independent Test**: sign in; check the address, the menu and the breadcrumb.

**Acceptance Scenarios**:

1. **Given** a signed-in person of any role, **When** they open `/`, **Then** Home shows, with "Home" the current item
   at the top of the menu and in the breadcrumb.
2. **Given** a person signs in from the sign-in page without a page to return to, **When** sign-in finishes, **Then**
   Home shows.

### Edge Cases

- The summary fails to load: the reason shows with "Try again", which loads it again.
- No languages at all: the page says there are none yet and points to Languages, instead of empty tables.
- Every language is retired: the readiness table says no language is in setup or active.
- A live revision whose publish time or summary is missing: the card leaves out what it doesn't have, in words.
- An app problem code the web app doesn't know: shown generically ("can't be published"), never breaking the page.
- A language named in an item that is not in the readiness rows: its code shows.
- The session ends while the page is open: the shared session handling returns the person to sign-in.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The menu MUST offer "Home" (`/`) as its first item, above the groups and with no group label, to every
  signed-in role; `/` MUST show Home (no redirect), and the breadcrumb (a single crumb) and the page heading MUST read
  "Home".
- **FR-002**: The page MUST read the summary in one request and show a loading state while it loads, and the reason
  with "Try again" when it fails.
- **FR-003**: The page MUST show the four counts with a line under each and a link to the page that holds them.
- **FR-004**: The page MUST list what needs attention: changes waiting to be published (when there is anything to
  publish and no publish is running), each app that can't be published with its problems in words, each short or failed library check, and each
  language with missing or out-of-date UI text; each item MUST link to the page that fixes it, with a distinct
  accessible name; an empty list MUST say nothing needs attention.
- **FR-005**: The Publish card MUST show the live revision (number, when, by whom, its languages and apps, a
  rollback's target) or that nothing is live; a running publish; and one line on what a publish now would do, or that
  the preview isn't available with its reason.
- **FR-006**: The readiness table MUST show one row per language the summary lists, with the columns of User Story 4;
  a failed part, a language left out of the UI text audit, and a zero total MUST each be said in words (the wording of
  the clarifications); percentages round down.
- **FR-007**: With no languages at all, the page MUST say so instead of showing empty parts.
- **FR-008**: The page MUST NOT offer any change; its header MUST offer "Upload content" and "Go to Publish" links.
- **FR-009**: The client MUST read `GET /api/home/summary` and check the answer's shape, keeping an unknown app problem
  code instead of rejecting the answer.
- **FR-010**: The mock MUST answer the summary from its own languages, library, UI text, language apps, library checks
  and revisions, following the API's rules (API DEVSPEC section 38).
- **FR-011**: The page MUST be loaded on demand (not in the start-up bundle), use the theme's tokens only, and pass the
  automated accessibility check with zero violations for every role.

### Key Entities

- **Summary**: counts, attention, publish, languages.
- **Counts**: languages by status; library items missing audio; UI text not approved; apps that can't be published.
- **Attention**: apps that can't be published (language, app, title, problems); short checks (language, app, title,
  status, reason); UI text gaps (language, name, missing, out of date).
- **Publish**: the live revision (number, published when and by whom, rollback target, languages and apps); the
  running publish; the pending changes (compared revision, summary, anything to publish, changes per language) or why
  they are unavailable.
- **Language readiness**: code, name, status, library (items, missing audio) or failed, UI text counts or none, apps
  (published, total), checks by status, failed parts.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After signing in, a person sees every item that needs attention without opening another page.
- **SC-002**: Every item that needs attention reaches the page that fixes it in one click.
- **SC-003**: Every role sees the page; no role sees a control on it that changes data.
- **SC-004**: A failure of one part (a language's library or checks, the publish preview) never blanks or breaks the
  page: each is said in words.
- **SC-005**: The automated accessibility check reports zero violations on the page for every role; the start-up
  bundle stays within its budget.

## Assumptions

- The summary's shape is the API's `HomeSummary` (`docs/openapi.yaml` and `src/features/home/home.types.ts` on the
  API's `develop`); it does not change here.
- "Apps published" means apps in the live revision, and the publisher is shown by email (both decided on the API side
  and recorded in its PRD, R-51).
- The page is not language-scoped; the top bar keeps its language picker, and the page does not change the current
  language.
- The mock has no failed parts and no unavailable preview of its own; tests stage those answers.
