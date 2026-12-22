# Test Plan: Small web fixes from the test of `develop`

**Feature**: `specs/150-small-web-fixes/` | **Branch**: `150-small-web-fixes` | **Date**: 2026-12-22
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: no page scrolls sideways: hidden text 1 px from one style; a table's scroll box keeps hidden text in.
- US2: "Goes live" only on apps that are on.
- US3: "<n> lang" counts languages.
- US4: a new engine or core slug's format checked before the reservation's question.
- US5: the sidebar's icons for UI text and Activity library.
- US6: focus after deleting a language; Content versions' buttons name their game.
- US7: leftover wording (Upload content, UI text's empty texts and Add dialog, a confirmation without a description).

### Out of scope

- #151 (refusals on their field, `maxLength`), #152 (the API's documents), the API.

## 2. Test Approach

| Level                 | Tooling                                         | Location                                                     |
| --------------------- | ----------------------------------------------- | ------------------------------------------------------------ |
| Behavior (component)  | Jest + React Testing Library + user-event + jest-axe | `LanguagesPage.spec.tsx`, `ReserveCards.spec.tsx`, `ItemLine.spec.tsx`, `PreviewThumb.spec.tsx`, `UiTextPage.spec.tsx`, `UploadCards.spec.tsx`, `SideNav.spec.tsx`, `AssetDetail.spec.tsx` |
| Shared UI             | Jest; computed styles in jsdom                  | `src/shared/ui/layout.spec.tsx`, `table.spec.tsx`, `dialog.spec.tsx`, `confirm.spec.tsx` |
| Domain logic          | Jest (pure `model/` functions)                  | `languages/model/appRows.spec.ts`, `inventory/model/buildTree.spec.ts`, `upload/model/uploadRules.spec.ts` |
| App flows             | Jest                                            | `src/app/App.spec.tsx`, `a11y.spec.tsx`, `PreviewDialog.spec.tsx`, `NotesDialog.spec.tsx`, `InventoryPage.spec.tsx` (the buttons by their new names) |
| Static analysis       | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`                          |
| Manual                | A browser at a 1,024 px window                  | US1.3 (§5)                                                   |

**Environments**: Node 22 in Docker (`node:22-bookworm-slim`, Docker Engine under WSL 2), jsdom (automated).

## 3. Traceability Matrix

| Story | Acceptance criterion (Given/When/Then) | Spec file → test name | Target file | Status |
| ----- | -------------------------------------- | --------------------- | ----------- | ------ |
| US1.1 | Hidden text is 1 px by 1 px, from one style | `layout.spec.tsx` → "draws hidden text 1 px by 1 px, not as wide as the page, and keeps it in the document (Git Issue 150, US1)"; `dialog.spec.tsx` → "draws a visually hidden description 1 px by 1 px (Git Issue 150, US1)"; `AssetDetail.spec.tsx` → "keeps its hidden status line 1 px wide, so it never widens the page (Git Issue 150, US1)" | `visually-hidden.ts`, `layout.tsx`, `dialog.tsx`, `AssetDetail.tsx` | ✅ Pass |
| US1.2 | A table's scroll box keeps hidden text in (it is positioned) | `table.spec.tsx` → "keeps hidden text inside its sideways scroll box, which is positioned, so it never widens the page (Git Issue 150, US1)" | `table.tsx` | ✅ Pass |
| US1.3 | At 1,024 px no page scrolls sideways, nor after a dialog from the "Actions" column closes | Manual (§5): not run | the above | ⚠️ Not run (evidence in §5) |
| US1.4 | Hidden text is still read | `layout.spec.tsx` → "renders secondary text, alerts, code and hidden text with MUI and the right semantics"; `dialog.spec.tsx` → "keeps a compact title and a visually hidden description in the accessible name and description (spec 004, T018)" | `layout.tsx`, `dialog.tsx` | ✅ Pass |
| US2.1 | An app that is on → "· Goes live: <packs>" | `appRows.spec.ts` → "says which pack versions go live for an app that is on, published or not: an app that is off or removed does not go live (Git Issue 150, US2)"; `LanguageAppsTab.spec.tsx` → "shows the title, engine and book, the pack versions that go live and the state (AC2)" | `model/appRows.ts`, `LanguageAppRow.tsx` | ✅ Pass |
| US2.2 | Off or removed → no "Goes live" | `appRows.spec.ts`, the same case; `LanguageAppsTab.spec.tsx` → "says "Goes live" on an app that is on, a "Not published" one included, and not on one that is off or removed (Git Issue 150, US2, review)" | `model/appRows.ts`, `LanguageAppRow.tsx` | ✅ Pass |
| US2.3 | On but not published → keeps "Goes live" | the same two cases | `model/appRows.ts`, `LanguageAppRow.tsx` | ✅ Pass |
| US3.1 | An engine's "<n> lang" counts languages ("4 lang") | `buildTree.spec.ts` → "groups engines by title with a count label", "counts each language once, whatever its number of versions, for an engine and for a core (Git Issue 150, US3)"; `InventoryPage.spec.tsx` → "groups content by engine, sorted by title, with slug and count" | `model/buildTree.ts` | ✅ Pass |
| US3.2 | A core's "core · <n> lang" too | `buildTree.spec.ts` → "counts each language once, …"; `InventoryPage.spec.tsx` → "counts a book's languages once each in its "core · <n> lang" line, however many versions (Git Issue 150, US3.2, review)" | `model/buildTree.ts`, `InventoryTree.tsx` | ✅ Pass |
| US4.1 | A bad engine slug → the message, no question, nothing sent | `uploadRules.spec.ts` → "refuses a slug with %s, saying the rule in the form's words" (5 rows); `ReserveCards.spec.tsx` → "checks an engine slug's format before asking whether to reserve it, and sends nothing when it is wrong (Git Issue 150, US4)" (a spy on the reservation: no call) | `model/uploadRules.ts`, `ReserveCards.tsx` | ✅ Pass |
| US4.2 | A bad core slug → "A core slug …" | `uploadRules.spec.ts` → "names a core slug as such"; `ReserveCards.spec.tsx` → "checks a core slug's format before asking whether to reserve it (Git Issue 150, US4)" | `model/uploadRules.ts`, `ReserveCards.tsx` | ✅ Pass |
| US4.3 | A good slug (64 characters, spaces around it) → the question as before | `uploadRules.spec.ts` → "takes a slug with %s" (5 rows); `ReserveCards.spec.tsx` → "reserves an engine slug after confirming it is permanent", "reserves a core slug for an initialized core-level engine only" | `model/uploadRules.ts` | ✅ Pass |
| US4.4 | An empty field → the existing message | `ReserveCards.spec.tsx` → "asks for a slug and reports duplicates", "reserves a core slug for an initialized core-level engine only" | `ReserveCards.tsx` | ✅ Pass |
| US5.1 | UI text and Activity library have their icons; none is blank | `SideNav.spec.tsx` → "gives every link a decorative icon, none a blank space, signed in as %s (Git Issue 150, US5)" (3 roles), "draws UI text with the text-fields icon and Activity library with the extension (puzzle piece) icon (Git Issue 150, US5)" | `SideNav.tsx` | ✅ Pass |
| US6.1 | After a delete, focus on the status filter | `LanguagesPage.spec.tsx` → "puts focus on the status filter once a deleted language has left the list (Git Issue 150, US6)" | `LanguagesPage.tsx` | ✅ Pass |
| US6.2 | After the last language, focus on "Add language" | `LanguagesPage.spec.tsx` → "puts focus on "Add language" when the last language is deleted and the filter goes with the table (Git Issue 150, US6)" | `LanguagesPage.tsx` | ✅ Pass |
| US6.3 | The delete and notes buttons name the version's game; no two share a name | `ItemLine.spec.tsx` → "names the delete and notes buttons with the version and its game", "names a book's version with the book and its engine"; `buildTree.spec.ts` → "names the engine for its runtimes and packs, and a book with its engine for the book's packs"; `InventoryPage.spec.tsx` → "gives no two version or preview buttons the same name, across every game (Git Issue 150, US6.3, review)" | `ItemLine.tsx`, `model/buildTree.ts` | ✅ Pass |
| US6.4 | The preview button names the game | `PreviewThumb.spec.tsx` → "names the preview with the version and its game, so two games' packs never share a name (Git Issue 150, US6)" | `PreviewThumb.tsx` | ✅ Pass |
| US7.1 | Upload content calls Languages a page | `UploadCards.spec.tsx` → "uploads a language pack with an icon, and needs a language" | `UploadCards.tsx` | ✅ Pass |
| US7.2 | A contributor's empty texts say an editor imports; an editor's keep the import | `uiText.spec.ts` → "tells an editor to import the English file, and a contributor that an editor imports it"; `UiTextPage.spec.tsx` → "tells a contributor with no UI text that an editor imports it, not to import it themselves (Git Issue 150, US7)", "keeps the import route in the empty text for an editor, who has the Import button (Git Issue 150, US7)" | `model/uiText.ts`, `UiTextPage.tsx`, `UiTextAuditPanel.tsx` | ✅ Pass |
| US7.3 | Once saved, the Add dialog is "Edit the English string" with the key as text; saved with Enter from the Key field, focus moves to the text field | `UiTextPage.spec.tsx` → "adds an English string by hand at the end of the list", "puts focus on the text field when a new string saved with Enter from its Key field takes that field away (Git Issue 150, US7.3, review)" | `UiTextDialog.tsx` | ✅ Pass |
| US7.4 | A confirmation without a description says its title once | `confirm.spec.tsx` → "reads a confirmation without a description once: its title names it and nothing repeats it as a description (Git Issue 150, US7)"; `AssetAudio.spec.tsx`'s removal case (unchanged) | `confirm-dialog.tsx` | ✅ Pass |

## 4. Edge Cases & Negative Tests

- A slug with spaces around it is trimmed and taken; a 65-character one, a capital, an underscore, a leading hyphen
  are refused (US4).
- An app that is on but not published keeps "Goes live" (US2.3); one with no packs has none.
- The last language deleted: focus on "Add language" (US6.2). A refused delete keeps the row, shows the API's message
  and leaves focus on its "Delete" button (`LanguagesPage.spec.tsx` → "keeps the row and its Delete button in focus
  when the API refuses a delete (Git Issue 150, US6, review)").
- A book with no title yet: its buttons name the book's slug (`gameTitle`, `buildTree.spec.ts`).

## 5. Manual & Exploratory Checklist

- **Not run: no page scrolls sideways at a 1,024 px window (US1.3).** jsdom has no layout, and no browser ran this
  branch's code. The evidence is the measurement on the local stack running `develop`'s build, whose code of these
  parts is the same, with the fix's two styles set in the page by hand (research.md R1): Languages 2,034 → 1,009 px
  (the window's width without its scroll bar), Users 2,019 → 1,009, MCP & developer tools 1,885 → 1,009, UI text
  1,866 → 1,024 (no scroll bar), Library 1,322 → 1,009, a language's Apps tab 1,300 → 1,024. The automated tests check
  the styles that cause and prevent it (US1.1, US1.2).
- **Not run: the page doesn't sit shifted left after a dialog closes** (open and close a dialog from the "Actions"
  column on Languages and Users at 1,024 px). It follows from the overflow (spec US1); it was not measured.
- Not run: a screen reader on the confirmation without a description (US7.4), the version buttons' names (US6.3) and
  the focus moves (US6.1, US6.2, US7.3); checked in jsdom only.

## 6. Results

### Full run

`CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size) and
`npm run specs:check -- --base origin/develop`, in the gate container (`node:22-bookworm-slim`, Docker Engine under
WSL 2, `git` installed, a fresh `node_modules`), on the branch's final head, all passing:

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | 0 warnings, 0 errors |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅      | 267 suites, 6151 tests, all passing |
| build       | ✅      | `tsc -b && vite build` |
| size        | ✅      | initial JS 138.56 kB gzip of 150 kB; the chunk graph sound |
| specs:check | ✅      | "spec documents: ok" |

### Coverage

`npm run test:coverage` (floor 80%): statements 94.5%, branches 87.26%, functions 96.89%, lines 96.24%; `src/build/`
100%, 81.95%, 100%, 100%.

### Per commit

Fast mode at every commit (lint, typecheck, the touched folders' specs at two workers, the five whole-tree specs; the
documents' commits lint, `docs.spec.ts`, `indexHtml.spec.ts`, `architecture.spec.ts` and, once a TESTSPEC fragment
existed (T010), `specs:check`), each named in its commit's `Gates (fast mode):` line. Red first: each fix's new cases
failed before its code (T001 4, T002 1, T003 3, T004 13, T005 4, T006 42 with the renamed buttons, T007 4, T020 1);
the review's test-only tasks were checked against a mutant instead (T012, T013, T017, T019: each fails with its fix
taken out, then put back). T021 changed wording with its tests.

## 7. Known Gaps & Risks

- jsdom has no layout: the sideways scroll itself (US1.3) is a check by hand, not run on this branch (§5, with the
  measurement on `develop`'s build as its evidence); the automated tests check the styles that cause and prevent it.
- Tests: 28 blocks added, none removed: 22 with the fixes (`SideNav.spec.tsx` 2, shared UI `layout`, `table`,
  `dialog`, `confirm` 1 each, `LanguagesPage.spec.tsx` 2, `appRows.spec.ts` 1, `AssetDetail.spec.tsx` 1, `ItemLine.spec.tsx` 2, the new
  `PreviewThumb.spec.tsx` 1, `buildTree.spec.ts` 2, `ReserveCards.spec.tsx` 2, `uploadRules.spec.ts` 3,
  `UiTextPage.spec.tsx` 2); the buttons' new names in `InventoryPage.spec.tsx`, `NotesDialog.spec.tsx`,
  `PreviewDialog.spec.tsx`, `a11y.spec.tsx` and `App.spec.tsx`. The review's fixes add 6 more (`LanguageAppsTab.spec.tsx`
  1, `LanguagesPage.spec.tsx` 1, `InventoryPage.spec.tsx` 2, `uiText.spec.ts` 1, `UiTextPage.spec.tsx` 1). Grep
  inventory 267 spec files, 2684 blocks (`develop`: 266, 2656).
- The independent review (no HIGH or MEDIUM; 5 LOW, 5 NIT) is answered by T012 to T021: tests for the row's "Goes
  live", a core's line, the empty texts in the model, a refused delete, the reservation not being sent and unique
  button names; the spec folder's file name and the shifted page named; focus after a save with Enter; two rewordings.
  Where a test could show it, each new test was checked against a mutant (it fails with the fix taken out, then put
  back): T012, T013, T017, T019.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Claude (agent) | 2026-12-22 | Ready |
| Reviewer  |      |      |          |
