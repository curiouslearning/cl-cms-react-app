# Feature Specification: Language page with an Apps tab

**Feature Branch**: `claude/clt-214-language-apps-3950c7` (from `origin/main`, `3fd5b67`)

**Created**: 2026-11-30

**Status**: Draft

**Jira**: [CLT-214](https://curiouslearning.atlassian.net/browse/CLT-214) ("[CMS] Manifest v2 · CMS app · Language page
with an Apps tab", epic CLT-198, draft id T13). Blocked by CLT-213 (the editor routes), merged on the API's `main`
(cl-cms-express-api PR #25, `5f5c811`) and deployed to the test environment.

**Roadmap**: Manifest v2 cut-over (epic CLT-198), phase P2.

**Input**: CLT-214's acceptance criteria (AC1 to AC13) and the API contract of CLT-213
([contracts/language-apps-api.md](contracts/language-apps-api.md), copied from `cl-cms-express-api` `docs/openapi.yaml`
and `src/features/language-apps/language-apps.types.ts` on its `main`, `5f5c811`).

## Scope

In this repository, front end only:

- A **language page** at `/languages/:code`, opened from the languages list, with two tabs: **Apps** and **Details**
  (the language's name, code, script, direction and status, with a link to the existing edit form for editors).
- The **Apps tab**: the language's app list, with on/off, remove and re-add, inline title edit and Reset, reorder by
  drag and drop and by Move up / Move down buttons, the notices and empty states, undo on a failed save, and a
  read-only view for users without an editor role.
- A client for the five language-app endpoints in `CmsApi`, `types.ts`, the HTTP client and the in-app mock, the mock
  following the API's rules closely enough to build and test the tab without the API.

Out of scope (each with its reason):

- **Uploading or publishing from this tab** (ticket, out of scope): the tab links to Upload and Publish instead.
- **Bulk changes across languages** (ticket, out of scope).
- **Version and "edited by/when" of the list** (CLT-143).
- **Deleting a pack version and the cacheable toggle** (CLT-215, Inventory).
- **Any API change**: none needed.

## Ticket requirements mapping

| Ticket AC | Requirement | Story |
| --- | --- | --- |
| AC1 open a language from the list; Apps tab lists every app with a lang pack | FR-001, FR-002, FR-003 | US1 |
| AC2 icon, title (default/edited), engine and book, pack versions, state, problems in plain words | FR-004, FR-005 | US1 |
| AC3 turn off / on; off apps stay, greyed, keep title and order | FR-007 | US2 |
| AC4 remove after a confirm; "Removed" section with Re-add | FR-008, FR-009 | US2 |
| AC5 inline title edit; empty restores the default; Reset clears all overrides | FR-010, FR-011 | US3 |
| AC6 reorder by drag and drop and Move up / Move down; one call | FR-012, FR-013 | US4 |
| AC7 0 visible apps: not published until one is visible | FR-014 | US1 |
| AC8 draft or retired: not published in that status; the list still works | FR-015 | US1 |
| AC9 no lang packs: empty state linking to Upload | FR-016 | US1 |
| AC10 failed save: change undone on screen and error shown | FR-017 | US2, US3, US4 |
| AC11 no editor role: read-only list | FR-018 | US1 |
| AC12 changes go live only after Publish, with a link | FR-019 | US1 |
| AC13 component tests for each state; accessibility checks pass | FR-021 | all |

## Clarifications

### Session 2026-11-30

Settled by the ticket and the contract (not reopened): the endpoints and their answers; removed apps are still in the
list (state `removed`); the order call names every app that is not removed exactly once; a title is trimmed and an
empty one clears it; Reset deletes the app's override (state, title and order). Decisions taken here, each derivable
from those sources:

- D1 (AC6 "reorder visible apps"): the reorderable list is every app that is **not removed**, off apps included,
  because the order call must name each of them and AC3 says off apps keep their order. Apps with problems are in it
  too (they are shown, just not published).
- D2: one reorder (one drop, one Move up or Move down press) sends one order call with the whole list.
- D3: every change shows at once (optimistic) and is replaced by the list the API answers; on a failure the screen goes
  back to the list as it was before that change and shows the API's message. Reset answers no list (204), so the tab
  reads the list again after it.
- D4: Reset is offered only when the app has an override: state not `on`, an edited title, or a saved order.
- D5: Re-add sets the state to `on`; the app goes back where its saved order puts it.
- D6: the tab opens by default (`/languages/:code`); Details is `?tab=details`, so each tab has a link.
- D7: the language's status comes from the languages list the app already reads; an unknown code shows "Language not
  found" with a link back to the list.
- D8: the title field takes at most 200 characters (the API's limit). Enter or leaving the field saves; Escape cancels;
  an unchanged value sends nothing.
- D9: drag and drop uses the browser's own drag events (no new library: none is in the app, and the Move buttons are
  the accessible path). Each move is announced in a polite live region ("Moved Title to position 2 of 5").

`/speckit-clarify` (2026-11-30) found no critical ambiguity left to ask.

## User Scenarios & Testing

### User Story 1 - See a language's apps (Priority: P1)

Anyone signed in opens a language from the languages list and sees the apps that language has, what will go live, and
why an app can't.

**Why this priority**: it is the base of every other story and the whole tab for contributors.

**Independent Test**: `LanguageAppsTab.spec.tsx` and `LanguagePage.spec.tsx` against the mock API, plus jest-axe.

**Acceptance Scenarios**:

1. **Given** the languages list, **When** I select a language's name, **Then** `/languages/<code>` opens with the
   language's name as the heading and an Apps tab, selected, listing every app that has a lang pack in it.
2. **Given** an app, **Then** its row shows its icon, its title marked "Default title" or "Edited title", its engine and
   book, the pack versions that will go live (for example "Engine v3 · Book v2 · Language v5"), its state, and each
   problem in plain words (for example "Missing game runtime: upload the FTM engine ZIP").
3. **Given** the language has no visible app, **Then** a notice says the language will not be published until at least
   one app is visible.
4. **Given** the language is draft or retired, **Then** a notice says a language in that status is not published, and
   the list still works.
5. **Given** the language has no lang packs, **Then** an empty state says so and links to the Upload page.
6. **Given** any state, **Then** the tab says changes go live only after Publish, with a link to the Publish page.
7. **Given** I am a contributor, **Then** the list is read-only: no switches, no Remove, Re-add, Reset, title field or
   Move buttons, and rows can't be dragged.
8. **Given** the list fails to load, **Then** the error and "Try again" show; trying again loads it.
9. **Given** the Details tab, **Then** it shows the language's name, native name, code, script, direction and status,
   and, for editors, an "Edit language" link to `/languages/<code>/edit`.

### User Story 2 - Turn apps off and on, remove and re-add (Priority: P1)

An editor decides which apps the language publishes.

**Independent Test**: `LanguageAppsTab.spec.tsx` (mock API) and `http/languageApps.spec.ts`.

**Acceptance Scenarios**:

1. **Given** an app that is on, **When** I turn its switch off, **Then** it stays in the list in its place, greyed,
   with its title, marked "Off", and the state call is sent; turning it on again sends `on`.
2. **Given** an app, **When** I press Remove, **Then** a confirm says it stays out of the language even when new packs
   are uploaded; cancelling changes nothing.
3. **Given** I confirm, **Then** the app leaves the list and shows in a "Removed" section with "Re-add".
4. **When** I press Re-add, **Then** the app is back in the list, on.
5. **Given** a save fails, **Then** the row goes back to how it was and the error is shown.

### User Story 3 - Rename an app and reset it (Priority: P2)

An editor gives an app the title the language's users should see, or puts it back to automatic.

**Independent Test**: `LanguageAppsTab.spec.tsx`.

**Acceptance Scenarios**:

1. **When** I press "Edit title", type a new title and press Enter (or leave the field), **Then** the title is saved
   trimmed and marked "Edited title".
2. **Given** I clear the title and save, **Then** the default title shows, marked "Default title".
3. **When** I press Escape, **Then** the edit is cancelled and nothing is sent.
4. **Given** an app with an override, **When** I press Reset, **Then** its state, title and order go back to automatic.
5. **Given** a save fails, **Then** the old title is back and the error is shown.

### User Story 4 - Reorder apps (Priority: P2)

An editor sets the order the apps appear in on devices.

**Independent Test**: `LanguageAppsTab.spec.tsx`, `model/appOrder.spec.ts`.

**Acceptance Scenarios**:

1. **When** I press "Move down" on the first app, **Then** it becomes second, one order call is sent naming every app
   that is not removed, and the move is announced.
2. **Given** the first app, **Then** its Move up is unavailable; the last app's Move down is unavailable.
3. **When** I drag an app onto another app's row, **Then** it takes that place and one order call is sent.
4. **Given** keyboard focus was on a Move button, **Then** after the move focus stays on that app's button.
5. **Given** the order save fails, **Then** the old order is back and the error is shown.

### Edge Cases

- An unknown problem code (the API's union is open) shows a generic "Can't be published (code)" line.
- An app whose icon is missing or fails to load shows a placeholder, not a broken image.
- Two quick changes: while a save runs, the other controls do nothing (they stay focusable, `aria-disabled`), so a
  rollback always returns to the last list the API answered (amended in T005: no queue of changes). Leaving a changed
  title field by clicking another control saves the title first, so that click is ignored too (T012).
- A 401 keeps the app-wide "session expired" handling.
- A 404 for the app list (the language was deleted after the page loaded) says "This language no longer exists."
  with a link to the list, not "Try again" (T013). An unknown code in the address shows "Language not found" (D7).

## Requirements

### Functional Requirements

- **FR-001**: The languages list MUST link each language's name to `/languages/<code>`.
- **FR-002**: `/languages/<code>` MUST show the language's name as the page heading, a link back to Languages, and two
  tabs: Apps (default) and Details (`?tab=details`).
- **FR-003**: The Apps tab MUST list every app the API returns for the language, apps not removed first in list order,
  then a "Removed" section.
- **FR-004**: Each row MUST show the app's icon (or a placeholder), title, "Default title" or "Edited title", engine and
  book, the chosen pack versions, its state ("Visible", "Off", or "Not published" when on with problems), and its
  problems in plain words.
- **FR-005**: Problem codes MUST be put in plain words: missing runtime (engine pack or engine record), invalid engine
  settings (user type or URL, with the reason), missing book pack, missing icon, pack not ready; any other code
  generically.
- **FR-006**: The tab MUST read the list with `GET /api/languages/:code/apps`.
- **FR-007**: Editors MUST be able to turn an app off and on (`PUT …/apps/:appKey/state`); off apps stay in place, greyed.
- **FR-008**: Editors MUST be able to remove an app after a confirm that says it stays out even when new packs are
  uploaded (state `removed`).
- **FR-009**: Removed apps MUST show in a "Removed" section with "Re-add" (state `on`).
- **FR-010**: Editors MUST be able to edit a title inline (`PUT …/apps/:appKey/title`), at most 200 characters; an
  empty title sends `null` and the default shows.
- **FR-011**: Editors MUST be able to Reset an app that has an override (`DELETE …/apps/:appKey/override`), then the
  list is read again.
- **FR-012**: Editors MUST be able to move an app that is not removed up or down by buttons, and by dragging its row
  onto another row.
- **FR-013**: Each reorder MUST be saved in one `PUT …/apps/order` naming every app that is not removed, in the new
  order.
- **FR-014**: With no visible app, a notice MUST say the language will not be published until at least one app is
  visible.
- **FR-015**: With status draft or retired, a notice MUST say the language is not published in that status.
- **FR-016**: With no apps at all, an empty state MUST say the language has no lang packs and link to `/upload`.
- **FR-017**: Every change MUST show at once; when its save fails, the screen MUST go back to the list before that
  change and show the error.
- **FR-018**: Users without an editor role MUST see the list without any control that changes it.
- **FR-019**: The tab MUST say that changes go live only after Publish, with a link to `/publish`.
- **FR-020**: The page MUST be loaded on demand (not in the start-up bundle), with a loading state and an error
  boundary.
- **FR-021**: Component tests MUST cover each state above, and the page, the remove confirm and each state MUST pass
  jest-axe; `/languages/:code` MUST be in the app-wide accessibility check.

### Key Entities

- **Language app**: one app of a language: its key (`engine` or `engine:book`), title and default title, state (on,
  off, removed), saved order, chosen packs (kind, version), icon, problems, and whether it is visible.
- **Language app list**: the language's code, its apps in list order, and how many are visible.

## Success Criteria

- **SC-001**: An editor can turn an app off, rename it, move it and remove it from one page, each in one action plus at
  most one confirm.
- **SC-002**: Every reorder can be done with the keyboard alone.
- **SC-003**: A failed save never leaves the screen showing a change the server did not keep.
- **SC-004**: The page and its dialog have zero automated accessibility violations, for all three roles.
- **SC-005**: The start-up bundle stays within its 150 kB budget.

## Assumptions

- The tab follows the API's answer after each change (it returns the whole list), so it never computes visibility or
  problems itself; the mock computes them only to stand in for the API.
- The icon is the chosen language pack's icon, shown through the existing content icon URL.
- Times and "edited by" are not shown (CLT-143).
