# Feature Specification: Small web screen fixes

**Feature Branch**: `077-web-screen-fixes`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Small web screen fixes: load failure and retry, unsaved-edit guard, language pages, text and README."

**Issue**: #77 in curiouslearning/cl-cms-express-api ("Small web screen fixes"); the folder number matches it.

**Requirements touched**: R-46 (resilience and accessibility, the issue's requirement), and through the screens it
changes R-02, R-03, R-04, R-06, R-07, R-10, R-13, R-18, R-19, R-23, R-26, R-34, R-38. No new requirement id.

Out of scope (the issue says so): text about manifests and promote/demote (for example the token permission "Edit (also
promote/demote, notes, manifests)") belongs to #44.

## Clarifications

### Session 2026-12-11

Answered by the implementing agent from issue #77 and the living documents (no human was asked; the run had no
review stop).

- Q: Which pages count as holding unsaved edits? → A: Schema builder (S16) and Edit requirements (S24), the pages that
  already ask on their own links (UISPEC §7.3).
- Q: Does choosing the sidebar item for the address already shown ask anything? → A: No; only a navigation to another
  address asks.
- Q: What does "Discard" after browser Back do when the page was the first one opened in the tab? → A: It goes back as
  the browser would (leaving the CMS); the browser's own `beforeunload` prompt does not show twice.
- Q: Where does the start-up failure's "Reload page" lead? → A: A full page reload of the same address, as on S3.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A failed load says so and can be tried again (Priority: P1)

A member of staff opens the CMS or a page whose data fails to load. Today the start-up placeholder "Loading the CMS…"
stays forever when the data layer's code can't be downloaded, and Content versions, Upload content and Users show the
error with no way to try again short of reloading.

**Why this priority**: an endless loading message and a dead-end error are the faults most likely to strand someone
(R-46).

**Independent Test**: make the data layer's download fail at start-up and see the error page with "Reload page"; make
each of the three pages' first load fail, press "Try again", and see the page load.

**Acceptance Scenarios**:

1. **Given** the data layer's code can't be downloaded at start-up, **When** the page has started, **Then** it shows the
   heading "The CMS couldn't be loaded", the download sentence as an alert, and a "Reload page" button, instead of
   "Loading the CMS…".
2. **Given** the data layer fails at start-up for another reason, **When** the page has started, **Then** the same
   heading shows with the error's message and "Reload page".
3. **Given** Content versions' first load fails, **When** the person presses "Try again loading the content versions"
   and the load now succeeds, **Then** the content versions show.
4. **Given** Upload content's first load fails, **When** the person presses "Try again loading the upload forms" and the
   load now succeeds, **Then** the five upload cards show.
5. **Given** an admin on Users whose first load fails, **When** they press "Try again loading the users" and the load
   now succeeds, **Then** the user list shows.

---

### User Story 2 - Unsaved edits are not lost by the menu or Back (Priority: P1)

An admin edits a schema (Schema builder) or a requirements list (Edit requirements) and, before saving, chooses another
item in the sidebar (or the navigation drawer) or presses the browser's Back button. Today only the page's own links ask
first; the menu and Back throw the edits away.

**Why this priority**: losing work silently is the worst outcome a form can have.

**Independent Test**: edit the schema builder, choose "Languages" in the sidebar, see "Discard your changes?"; cancel
and the edits are still there; confirm and the Languages page opens. The same with browser Back.

**Acceptance Scenarios**:

1. **Given** unsaved edits on a guarded page, **When** the person chooses another sidebar item, **Then** the dialog
   "Discard your changes?" asks first, with the page's own description and the buttons "Cancel" and "Discard".
2. **Given** that dialog, **When** the person presses "Cancel", **Then** they stay on the page with their edits.
3. **Given** that dialog, **When** the person presses "Discard", **Then** the chosen page opens.
4. **Given** no unsaved edits, **When** the person chooses a sidebar item, **Then** it opens at once with no dialog.
5. **Given** unsaved edits on a guarded page, **When** the person presses the browser's Back button, **Then** the same
   dialog asks first; "Cancel" keeps the page and its edits, "Discard" goes back.
6. **Given** unsaved edits that are then saved, **When** the person presses Back or chooses a sidebar item, **Then**
   nothing asks.

---

### User Story 3 - Adding or editing a language is its own page (Priority: P2)

An editor presses "Edit language" on a language's page, or "Add language" or a row's "Edit" on the Languages list.
Today the form opens under the Languages list, so "Edit language" on a language's page drops the person back on the
list; and a contributor who opens `/languages/new` sees two page headings (the list's "Languages" and "Not authorized").

**Why this priority**: it is a visible layout fault and an accessibility fault (one `h1` per page, R-46), but no data is
at risk.

**Independent Test**: open `/languages/new` as an editor and as a contributor and count the page headings; press "Edit
language" on a language's page, then "Cancel", and land back on that page.

**Acceptance Scenarios**:

1. **Given** an editor on `/languages/new`, **When** the page opens, **Then** its only page heading is "Add language",
   the Languages table is not shown, and "Language code" has focus.
2. **Given** an editor on `/languages/<code>/edit`, **When** the page opens, **Then** its only page heading is "Edit
   language — <code>".
3. **Given** a contributor on `/languages/new` (or an edit address), **When** the page opens, **Then** "Not authorized" is
   the only page heading and the Languages table is not shown.
4. **Given** an editor who opened the form with "Edit language" on a language's page, **When** they press "Cancel" or
   save, **Then** they return to that language's page.
5. **Given** an editor who opened the form from the Languages list (or by address), **When** they press "Cancel" or
   save, **Then** they return to the Languages list, which shows the change.
6. **Given** an unknown code on the edit address, **When** the page opens, **Then** it says "Language not found" with
   "Back to languages".

---

### User Story 4 - Up-to-date text (Priority: P2)

Several screens name things that no longer exist or say them in code.

**Independent Test**: read each screen below.

**Acceptance Scenarios**:

1. **Given** MCP & developer tools, **When** it shows, **Then** the description names `/api/mcp` and
   `Authorization: Bearer <token>` and does not mention `x-api-key`.
2. **Given** a word's sounds builder whose language's letters have no sounds, **When** it shows, **Then** it says
   "This language's letters have no sounds yet. Add sounds to its letters in the Library first." (no "Graphemes pages").
3. **Given** a rollback refused because files are missing, **When** the outcome shows, **Then** it says "Upload the
   missing packs again on the Upload content page, or roll back to another revision."
4. **Given** the add-language form with no code, **When** it is submitted, **Then** it says "Language code is required"
   (the field's own name).
5. **Given** Users, **When** it shows, **Then** each row's role select shows "Admin", "User" or "Contributor" (the saved
   values stay `admin`, `user`, `contributor`).
6. **Given** any signed-in page, **When** the sidebar's account card shows, **Then** it shows the role as "Admin",
   "User" or "Contributor".

---

### User Story 5 - The language list is not fetched on every page change (Priority: P3)

The top bar's language picker fetches the language list again on every navigation. It should fetch it once, again after
a language is added, edited, moved or deleted in the CMS, on "Retry", and when the person comes back to the browser tab
(so a change made elsewhere still shows up).

**Independent Test**: count the language-list requests while moving between pages.

**Acceptance Scenarios**:

1. **Given** the picker has loaded, **When** the person moves between pages, **Then** the language list is not
   requested again.
2. **Given** a language was retired or added elsewhere, **When** the person comes back to the CMS's browser tab,
   **Then** the picker shows the new list (falling back to English if the chosen one was retired).
3. **Given** a language is added, edited, moved or deleted in the CMS, **When** that change succeeds, **Then** the
   picker shows it without a page change.

---

### User Story 6 - The README describes the app as it is (Priority: P3)

A developer reads the web README.

**Independent Test**: every path the README names exists; its route list matches the router.

**Acceptance Scenarios**:

1. **Given** the README, **When** it lists routes, **Then** they are the routes the app has (including `/languages/:code`,
   `/library`, `/ui-text` and the requirements screens, with the old Graphemes, Words and Manifests addresses described
   as redirects).
2. **Given** the README, **When** it describes the HTTP client, **Then** it does not give an operation count that goes
   out of date.
3. **Given** the README, **When** it names a file of this repository, **Then** that file exists.

### Edge Cases

- The breadcrumb's crumbs are plain text, not links, so they cannot leave a page and need no guard.
- Closing or reloading the tab with unsaved edits keeps the browser's own `beforeunload` prompt.
- Back pressed again while the question is open is not held back: the browser does not wait for the question (a
  known limit, research R2).
- Choosing the sidebar item for the address already shown does not ask.
- A start-up failure happens before any route renders, so it shows the full-page message without the shell.
- A retry that fails again shows the new error with the same "Try again" button.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When the data layer fails to load at start-up, the app MUST replace "Loading the CMS…" with a full-page
  message (heading "The CMS couldn't be loaded", the reason as an alert, "Reload page").
- **FR-002**: Content versions, Upload content and Users MUST show a load failure with a "Try again" button whose name
  says what is retried, and the button MUST load the page's data again.
- **FR-003**: A page with unsaved edits (Schema builder, Edit requirements) MUST ask "Discard your changes?" before the
  sidebar or navigation drawer opens another page, and before browser Back or Forward leaves it.
- **FR-004**: Cancelling that question MUST keep the person on the page with their edits; discarding MUST complete the
  navigation they asked for.
- **FR-005**: The add and edit language forms MUST be pages of their own with one page heading; the not-authorized
  screen at those addresses MUST be the only page heading.
- **FR-006**: The language form MUST return to the language's page when opened from it, and to the Languages list
  otherwise.
- **FR-007**: The text listed in User Story 4 MUST read as given there.
- **FR-008**: The current-language picker MUST NOT fetch the language list on navigation; it MUST fetch it at start, on
  retry, after an in-app language change, and when the tab becomes visible again.
- **FR-009**: The README MUST list the current routes and name only files that exist.

### Key Entities

- **Unsaved-changes guard**: whether the current page holds unsaved edits and how to describe them in the question.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: No page or start-up failure leaves the person without a way to try again (0 dead ends among the screens
  named here).
- **SC-002**: 0 unsaved edits lost to the sidebar, drawer or browser Back without a question.
- **SC-003**: Every language-form address shows exactly 1 page heading for every role.
- **SC-004**: Moving between 5 pages after start-up makes 0 extra language-list requests.
- **SC-005**: Zero automated accessibility violations on the changed pages, as before.

## Assumptions

Questions the issue leaves open, answered from the issue and the living documents (no human was asked; recorded here
as the rules require):

- **Start-up retry is a reload.** A failed code download can't be retried in place (the browser keeps the failed
  import), so the start-up message offers "Reload page", worded as the existing full-page error (UISPEC S3).
- **Which pages are guarded.** The two pages that already track unsaved edits and ask on their own links: Schema builder
  (S16) and Edit requirements (S24). The content form and dialogs are not in the issue and are unchanged.
- **Which links are guarded.** The sidebar and the navigation drawer (the same items). The breadcrumb has no links
  (UISPEC §3.3), so the issue's "breadcrumb" needs nothing. Browser Back and Forward are guarded within the CMS.
- **Role names.** "Admin", "User" and "Contributor", the words the "Permission level" options on Users already start
  with, so the screen uses one name per role.
- **Where the language form returns.** To the language's page when opened from it, otherwise to the list (the old
  behaviour).
- **When the language list is fetched again.** Navigation no longer triggers it; coming back to the tab does, so changes
  made in another tab or by someone else still appear without a reload.
- **Wording** of the replaced sentences and retry buttons is chosen to match the existing screens; it is listed in User
  Story 4 and FR-002.
