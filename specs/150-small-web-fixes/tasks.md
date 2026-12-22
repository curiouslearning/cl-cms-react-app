---
description: "Tasks for Git Issue 150 (web): small web fixes from the test of develop"
---

# Tasks: Small web fixes from the test of `develop` (Git Issue #150)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md)

**Tests**: MANDATORY. Each task's `it(...)` cases are written first and seen failing on the tree before the task's
code; expectations of the old behaviour are changed in the same task.

## Commits

- One task = one commit with its code, its tests and its `[X]` here:
  `<type>(150-small-web-fixes): <TaskID> <summary>`, body `Spec: specs/150-small-web-fixes/tasks.md#<TaskID>`,
  `Part of curiouslearning/cl-cms-express-api#150`, `Gates (fast mode): …`, then the `Co-Authored-By` trailer.
- Fast mode: lint, typecheck, the touched folders' specs (Jest at two workers) and, for any change under `src/`, the
  five whole-tree specs (`src/app/styling.spec.ts`, `architecture.spec.ts`, `fonts.spec.ts`, `startup.spec.ts`,
  `indexHtml.spec.ts`). A documents-only commit: lint and `src/app/docs.spec.ts`, `indexHtml.spec.ts`,
  `architecture.spec.ts`.
- Source comments say "Git Issue 150", never "#" and the number.
- One task per part of the issue, in its order; the documents last.

## Phase 1: The fixes

- [X] T001 [US1] Hidden text 1 px from one shared style; the table's scroll box positioned (FR-001):
  `src/shared/ui/visually-hidden.ts` (new, `VISUALLY_HIDDEN`), `layout.tsx` (`VisuallyHidden`), `table.tsx`,
  `dialog.tsx`, `confirm-dialog.tsx`,
  `src/features/library/components/AssetDetail.tsx`. Tests: `layout.spec.tsx` (1 px by 1 px, still in the document),
  `table.spec.tsx` (the scroll box is positioned), `dialog.spec.tsx` (a hidden description is 1 px),
  `AssetDetail.spec.tsx` (the status line is 1 px).
- [X] T002 [US2] "Goes live" only on apps that are on (FR-002): `languages/model/appRows.ts` (`goesLiveText`),
  `LanguageAppRow.tsx`. Tests: `appRows.spec.ts` (on with packs; on but not published; off; removed; on without packs).
- [X] T003 [US3] "N lang" counts languages (FR-003): `inventory/model/buildTree.ts` (`languageCount`,
  `CoreNode.countLabel`), `InventoryTree.tsx`. Tests: `buildTree.spec.ts` (Feed The Monster "4 lang"; a core with a
  language in two versions), `InventoryPage.spec.tsx` (the engine's line).
- [X] T004 [US4] The slug's format before the confirmation (FR-004): `upload/model/uploadRules.ts` (`slugProblem`),
  `ReserveCards.tsx`. Tests: `uploadRules.spec.ts` (the rule: pattern, 64 characters, trimmed), `ReserveCards.spec.tsx`
  (a bad engine slug and a bad core slug: the message, no confirmation, nothing sent).
- [X] T005 [US5] The sidebar's icons for UI text and Activity library (FR-005): `src/app/layout/SideNav.tsx`. Tests:
  `SideNav.spec.tsx` (every item has an icon, for each role with Advanced open).
- [X] T006 [US6] Focus after deleting a language; version buttons name their game (FR-006): `LanguagesPage.tsx`,
  `inventory/model/buildTree.ts` (`gameTitle`), `ItemLine.tsx`, `PreviewThumb.tsx`. Tests: `LanguagesPage.spec.tsx`
  (focus on the filter group after a delete; on "Add language" after the last), `buildTree.spec.ts` (`gameTitle`),
  `ItemLine.spec.tsx` (the delete and notes names), `PreviewThumb.spec.tsx` (new: the preview's name); the specs that
  find these buttons by name (`InventoryPage.spec.tsx`, `NotesDialog.spec.tsx`, `PreviewDialog.spec.tsx`,
  `src/app/a11y.spec.tsx`, `src/app/App.spec.tsx`) use the new names.
- [X] T007 [US7] Leftover wording (FR-007): `UploadCards.tsx`; `ui-text/model/uiText.ts` (`noUiText`,
  `noEnglishUiText`), `UiTextPage.tsx`, `UiTextAuditPanel.tsx` (by role);
  `UiTextDialog.tsx` (once saved); `confirm-dialog.tsx` (no hidden copy of the title). Tests: `UploadCards.spec.tsx`,
  `UiTextPage.spec.tsx` (a contributor's empty Strings and Audit; the Add dialog once saved), `confirm.spec.tsx` (a
  confirmation without a description is named by its title and has no description).

## Phase 2: Living documents (FR-008)

- [X] T008 UISPEC: 3.2 (the icons), S7 (focus after a delete), S9 (the "Goes live" line), S20 (the count, the
  buttons' names), S26 (the slug check, the wording), S31 (the empty text by role), S33 (the title once saved), 7.3
  (a confirmation without a description), 7.5 (S7's focus); fragment `docs/specs/changes/150-uispec.md`.
- [X] T009 DEVSPEC: 12.1 and 12.4, 13.1, 16, 17 and 29 (hidden text and table scroll boxes); fragment `150-devspec.md`.
- [X] T010 TESTSPEC: the per-section counts and checks of the touched spec files; fragment `150-testspec.md`.
- [X] T011 `CHANGELOG.md` under Unreleased.

## Phase 3: Review findings

The independent review found no HIGH or MEDIUM problems: 5 LOW and 5 NIT (`F1` to `F10`). Each one fixed here is
its own task and commit.

- [X] T012 Fix T002's tests (review F1, LOW): no test read the row's "Goes live", only the rule in `model/appRows.ts`;
  putting the old condition back in `LanguageAppRow.tsx` left every test green. `LanguageAppsTab.spec.tsx` checks an
  app that is off and one that is removed have no "Goes live", and an app that is on but not published keeps it (it
  fails with the old condition put back). TESTSPEC 18 and its fragment.

- [X] T013 Fix T003's tests (review F2, LOW): no test read a core's "core · <n> lang" line (`InventoryTree.tsx`), only
  `CoreNode.countLabel` in `buildTree.spec.ts`. `InventoryPage.spec.tsx` uploads a second English pack for The Fox and
  checks its line says "core · 2 lang" (it fails with the version count put back). TESTSPEC 22 and its fragment.

- [X] T014 Fix T007's tests (review F3, LOW): the empty texts by role (`noUiText`, `noEnglishUiText`) were proved only in
  the page spec, and an editor's "Choose English and import … first" was asserted nowhere. `model/uiText.spec.ts`
  gives all four texts; the page spec keeps the wiring (a contributor's texts on the Strings and Audit tabs, an
  editor's on English). TESTSPEC 31 and its fragment.

- [X] T015 Fix the spec folder (review F5, LOW): spec.md's FR-001 and plan.md put the shared hidden-text style in
  `layout.tsx` (`@/shared/ui/layout`) and had the confirmation use it. It is `VISUALLY_HIDDEN` in
  `src/shared/ui/visually-hidden.ts`, and since T007 the confirmation hides nothing.

- [X] T016 Fix T006's tests (review F6, NIT): the spec's edge case "a delete that fails moves no focus" had no test,
  nor did a refused delete on Languages. `LanguagesPage.spec.tsx` refuses one: the API's message shows, the row stays
  and focus is back on its "Delete" button. TESTSPEC 18 and its fragment.

- [X] T017 Fix T004's tests (review F7, NIT): "nothing is sent" was checked on the mock's data, which the mock keeps
  free of a bad slug itself. `ReserveCards.spec.tsx` spies on `api.slugs.reserveEngine` and `reserveCore` and expects
  no call.

- [X] T018 Name the issue's "shifted left after a dialog" (review F9, NIT): spec.md US1 and research.md R1 say it follows
  from the overflow (a dialog gives focus back to an opener past the window's edge, which scrolls the page sideways),
  and US1.3's check by hand includes closing a dialog from the "Actions" column on Languages and Users.

- [X] T019 Fix T006's tests (review F10, NIT): US6.3's "no two versions' buttons share a name" was claimed, not checked.
  `InventoryPage.spec.tsx` collects every delete, notes and preview button's name on the sample data and expects no
  repeat (it fails with the game left out of the names). TESTSPEC 22 and its fragment.

- [X] T020 Fix T007 (review F4, LOW): a new string saved with Enter from its Key field lost focus, as that field goes
  once the string is saved, and it fell to the page. Once saved, focus moves to the string's text field when it has
  left the dialog; saved with the "Add" button, focus stays on that button. Test: `UiTextPage.spec.tsx` (Enter in the
  Key field, then focus on the text field). spec.md (US7.3, Decisions), UISPEC S33, TESTSPEC 31 and their fragments.

- [X] T021 Fix T004's and T007's wording (review F8, NIT): the slug message didn't say "only", so it read as a
  description rather than the reason for the refusal, and a contributor's "An editor imports the parent app's English
  file first." had nothing for "first" to refer to. Now "An engine slug can have only lowercase letters, digits and
  hyphens, must start with a letter or digit, and can be at most 64 characters." ("A core slug …") and "No English UI
  text yet. Once an editor imports the parent app's English file, its strings can be translated here." spec.md
  (US4.1, US7.2, Decisions), UISPEC S26 and S31.

- [X] T022 Fix T012: section 18 gave `LanguageAppsTab.spec.tsx` 55 blocks where the file had 56 before this branch, so
  T012's 56 is one short; the grep gives 57. TESTSPEC 18 and its fragment.

- [X] T023 `test-plan.md` (the traceability matrix with the review's cases, the full run's results and coverage, the
  manual checks not run with their evidence) and the TESTSPEC section 7 fragment `150-testspec-7.md`, with a line in
  `150-testspec.md`: the full run's counts, no commit id.
