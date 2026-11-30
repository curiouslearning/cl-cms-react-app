---

description: "Tasks for spec 024, the language page with an Apps tab (React)"
---

# Tasks: Language page with an Apps tab

**Jira**: [CLT-214](https://curiouslearning.atlassian.net/browse/CLT-214)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/language-apps-api.md](contracts/language-apps-api.md), [quickstart.md](quickstart.md)

**Prerequisites**: branch `claude/clt-214-language-apps-3950c7` from `origin/main` (`3fd5b67`); the API's CLT-213 on its
`main` (`5f5c811`).

**Tests**: MANDATORY (Constitution III, ticket AC13). Every task writes its `it(...)` cases first, runs them, sees them
fail, then implements (Red → Green).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1 to US4)

## Commits

- One task = one commit: the task's code, its tests, and its `[X]` in this file. `npm run verify` passes at every
  commit.
- Subject: `<type>(024-language-apps): <TaskID> <imperative summary>`; body line
  `Spec: specs/024-language-apps/tasks.md#<TaskID>`; trailer `Refs: CLT-214`.
- A fix to a committed task is a new task with the next free ID that names the task it fixes.

---

## Phase 1: Spec

- [X] T001 Spec artifacts in `specs/024-language-apps/` (spec, plan, research, data model, quickstart, contract copy,
  checklist, tasks), one `docs(024-language-apps)` commit.

---

## Phase 2: Foundational (blocks every story)

- [X] T002 The language-apps client: `LanguageApp`, `LanguageAppList`, `AppProblem` (open union), `AppState`,
  `ChosenPack`, `AppIcon` appended to `src/shared/api/types.ts`; `LanguageAppsApi` and `CmsApi.languageApps` in
  `CmsApi.ts`; `src/shared/api/http/languageApps.ts` (+ `.spec.ts`: the five routes, encoded path segments, bodies,
  decoding, an unknown problem code kept, 204 reset) wired in `createHttpApi.ts`; `src/shared/api/mock/languageApps.ts`
  (+ `.spec.ts`: list built from the language's packs with problems and list order, the API's 404/400/403 rules,
  overrides kept only when they differ from the default) with `db.languageAppOverrides`, wired in `createMockApi.ts`;
  type exports in `index.ts`. Additive blocks only (plan: merge with CLT-215).
- [X] T003 [P] Pure model in `src/features/languages/model/`: `appOrder.ts` (`moveKey`, `orderKeys`), `problemText.ts`
  (each code in plain words, unknown codes generic), `appRows.ts` (`splitApps`, `stateLabel`, `packText`,
  `hasOverride`, and the optimistic transforms `withState`, `withTitle`, `withOrder`), each with its `.spec.ts`.

---

## Phase 3: User Story 1 - See a language's apps (P1) 🎯 MVP

- [X] T004 [US1] The language page: `languages/:code` route (sibling of `languages`, lazy through the languages
  chunk), the language name in the list links to it, `LanguagePage.tsx` (heading, back link, Apps/Details tabs with
  `?tab=details`, Details with "Edit language" for editors, "Language not found"), `LanguageAppsTab.tsx` and
  `LanguageAppRow.tsx` read-only: rows (icon or placeholder, title with Default/Edited title, engine and book, pack
  text, state chip, problems), the Removed section, the no-visible-app, status and Publish notices, the empty state
  linking to Upload, load failure with Try again; `/languages/:code` in `app/a11y.spec.tsx`. Specs:
  `LanguagePage.spec.tsx`, `LanguageAppsTab.spec.tsx` (US1 scenarios 1 to 9, axe), `routes.spec.tsx`,
  `LanguagesPage.spec.tsx` (the link).

---

## Phase 4: User Story 2 - Off and on, remove and re-add (P1)

- [X] T005 [US2] Editors only: the on/off switch (greyed "Off" row), Remove with its confirm, Re-add in the Removed
  section; optimistic change queue with rollback and the error shown (inline alert); one save at a time; contributors see no
  control. Specs: `LanguageAppsTab.spec.tsx` (US2 scenarios 1 to 5, US1 scenario 7, axe on the confirm).

---

## Phase 5: User Story 3 - Rename and reset (P2)

- [X] T006 [US3] Inline title edit (Edit title → labelled field, max 200, Enter/blur saves, empty sends null, Escape
  cancels, focus back) and Reset (only with an override; reads the list again). Specs: US3 scenarios 1 to 5.

---

## Phase 6: User Story 4 - Reorder (P2)

- [X] T007 [US4] Move up / Move down (unavailable at the ends, focus kept on the moved app, move announced in a polite
  live region) and native drag and drop of a row onto another; one order call per move with every app not removed;
  rollback on failure. Specs: US4 scenarios 1 to 5 (`fireEvent` for the drag events only).

---

## Phase 6b: QA fixes (independent review, 2026-11-30)

- [X] T010 Fix T006: Reset shows at once (on, default title, no order) and answers nothing; the list is then read
  again, and a failed read shows as a load failure with "Try again", never as "undone" (the server kept the reset).
- [X] T011 Fix T005: the on/off switch's visible label is "Show", the first word of its name "Show <title>" (WCAG
  2.5.3 label in name; it read "On").
- [X] T012 Fix T005 and T007: focus stays on the pressed control's app while a save runs (Move up/down, Remove, Re-add,
  Reset), not only once it ends; tests for a failed remove and a failed re-add (row back, error shown, focus back);
  the spec states that a click made while a title save starts is ignored like any other during a save.
- [X] T013 Fix T004: a 404 for the app list (the language was deleted) says the language no longer exists, with a link
  to the list, instead of "Try again"; the tab is keyed by language, so a save still running for one language can't
  show on another's page; a test that `/languages/new` still opens the add form.
- [X] T014 Fix T007: a row whose title is being edited can't be dragged (the field keeps its caret); the drop outline
  clears when the pointer leaves the list; tests for an upward drop and a drop on the dragged row itself (no call).
- [X] T015 Fix T002: a known problem code whose fields changed shape is kept as an unknown one instead of failing the
  whole list; the mock lets a removed app whose lang pack is gone be set back on, checks a title's length before
  trimming as the API does, and drops an unexplained cast.
- [X] T016 Fix T013: the spec's edge case names the text the tab shows for a deleted language ("This language no
  longer exists."), apart from the page's "Language not found" for an unknown code (found by the QA re-check).

---

## Phase 7: Polish

- [ ] T008 `CHANGELOG.md` under `[Unreleased]`, linking the spec folder.
- [ ] T009 `specs/024-language-apps/test-plan.md` from the template: traceability for AC1 to AC13, coverage and
  `verify` results.

## Dependencies

T001 → T002 → T004 → T005 → T006 → T007 → T008 → T009; T003 after T001, before T004.
