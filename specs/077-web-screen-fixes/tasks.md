---
description: "Task list for 077-web-screen-fixes"
---

# Tasks: Small web screen fixes

**Input**: Design documents from `specs/077-web-screen-fixes/` (spec, plan, research, data-model, quickstart)

**Tests**: required by the constitution (Principle III). Each task writes its `it(...)` cases first, runs them and sees
them fail, then implements; the test and the code land in the task's one commit.

**Gates**: fast mode (the user's instruction): each commit runs `npm run lint`, `npm run typecheck` and the spec files
for the files it touches, and says so in a `Gates (fast mode): …` body line. `npm run verify` runs once at the end.

## Format: `[ID] [P?] [Story] Description`

No Setup or Foundational phase: nothing blocks the stories; each story's tasks touch their own files.

---

## Phase 1: User Story 1 - A failed load says so and can be tried again (P1) 🎯 MVP

**Goal**: no endless "Loading the CMS…", no dead-end load error. **Independent Test**: spec US1.

- [X] T001 [US1] Start-up failure page: add `StartupFailure({ error })` to `src/app/pages/RouteErrorPage.tsx` (router-free,
  own `ThemeProvider` + `CssBaseline`, heading "The CMS couldn't be loaded", the download sentence for a chunk error,
  otherwise the error's message, as `role="alert"`, and "Reload page" calling `reloadPage`); `src/main.tsx` renders it
  when `createApi()` rejects. Tests in `src/app/pages/RouteErrorPage.spec.tsx` (spec US1 scenarios 1–2, axe clean).
- [X] T002 [P] [US1] Content versions retry: `src/features/inventory/components/InventoryPage.tsx` shows `LoadFailure`
  with "Try again loading the content versions" calling `result.reload`. Test in `InventoryPage.spec.tsx` (US1-3).
- [X] T003 [P] [US1] Upload retry: `src/features/upload/components/UploadPage.tsx` shows `LoadFailure` with "Try again
  loading the upload forms". New `src/features/upload/components/UploadPage.spec.tsx` (US1-4).
- [X] T004 [P] [US1] Users retry: `src/features/users/components/UsersPage.tsx` shows `LoadFailure` with "Try again
  loading the users". Test in `UsersPage.spec.tsx` (US1-5).

---

## Phase 2: User Story 2 - Unsaved edits are not lost by the menu or Back (P1)

**Goal**: the sidebar, drawer and browser Back ask before discarding edits. **Independent Test**: spec US2.

- [X] T005 [US2] Guard module `src/shared/ui/unsaved-changes.tsx`: `UnsavedChangesProvider`, `useUnsavedChanges(dirty,
  description)` (registers the page, `beforeunload`, the marked history entry and the `popstate` question per
  research R2) and `useLeaveGuard()` (resolves `true` when nothing is unsaved or the person discards). Without a
  provider it does nothing. Tests in `src/shared/ui/unsaved-changes.spec.tsx` with a `BrowserRouter`: Back asks;
  Cancel keeps; Discard goes back; clean pages and saved edits do not ask (US2-5, US2-6).
- [X] T006 [US2] Sidebar and drawer ask first: `src/app/layout/SideNav.tsx` (`NavItemLink`) asks `useLeaveGuard()`
  before following a link to another address and, after Discard, navigates (replacing the marked entry);
  `src/app/layout/SignedInShell.tsx` mounts `UnsavedChangesProvider` inside `ConfirmProvider`. Tests in
  `src/app/layout/SideNav.spec.tsx` (US2-1 to US2-4).
- [X] T007 [US2] Builders use the guard: `src/features/apps/components/SchemaBuilderPage.tsx` and
  `src/features/requirements/components/RequirementsBuilderPage.tsx` call `useUnsavedChanges` (replacing their own
  `beforeunload` effects, same descriptions as their own-link confirmations). Test through the whole app in
  `src/app/shell.spec.tsx`: an edited schema, then "Languages" in the sidebar asks "Discard your changes?".

---

## Phase 3: User Story 3 - Adding or editing a language is its own page (P2)

**Goal**: one page heading on each language-form address. **Independent Test**: spec US3.

- [X] T008 [US3] Language form as its own page: in `src/app/routes.tsx` make `languages/new` and
  `languages/:code/edit` siblings of the list under `RequireRole requires="editor"`; `LanguageForm.tsx` loads
  `listWithCounts` itself (loading, `LoadFailure`), shows `PageHeader` "Add language" / "Edit language — <code>",
  returns to `location.state.from` when it starts with `/languages/`, else `/languages`; `LanguagePage.tsx`'s "Edit
  language" passes `state.from`; `LanguagesPage.tsx` drops its `Outlet`; remove `outlet.ts`. Tests in
  `LanguageForm.spec.tsx`, `LanguagesPage.spec.tsx`, `src/app/a11y.spec.tsx` / `guards` as affected (US3-1 to US3-6).

---

## Phase 4: User Story 4 - Up-to-date text (P2)

- [X] T009 [P] [US4] MCP endpoint text: `src/features/tokens/components/TokensPage.tsx` names `/api/mcp` and
  `Authorization: Bearer <token>`, no `x-api-key`. Test in `TokensPage.spec.tsx` (US4-1).
- [X] T010 [P] [US4] Sounds hint: `src/features/words/components/SegmentBuilder.tsx` says "This language's letters have
  no sounds yet. Add sounds to its letters in the Library first." Test in `SegmentBuilder.spec.tsx` (US4-2).
- [X] T011 [P] [US4] Rollback text: `src/features/publish/model/rollbackOutcome.ts` says "Upload the missing packs again
  on the Upload content page, or roll back to another revision." Test in `rollbackOutcome.spec.ts` (US4-3).
- [X] T012 [P] [US4] Language code message: `src/features/languages/model/languageRules.ts` says "Language code is
  required". Tests in `languageRules.spec.ts` / `LanguageForm.spec.tsx` (US4-4).
- [X] T013 [US4] Role names: `roleLabel` in `src/features/auth/model/permissions.ts` ("Admin", "User", "Contributor"),
  exported from `src/features/auth/index.ts`; used by `src/app/layout/SidebarUserCard.tsx` and the role select in
  `src/features/users/components/UsersPage.tsx` (values unchanged). Tests in `permissions.spec.ts`,
  `SidebarUserCard.spec.tsx`, `UsersPage.spec.tsx` (US4-5, US4-6).

---

## Phase 5: User Story 5 - The language list is not fetched on every page change (P3)

- [X] T014 [US5] `src/features/current-language/components/CurrentLanguageProvider.tsx`: no refetch on navigation;
  refetch when the document becomes visible again (`visibilitychange`). Tests in `LanguageSelector.spec.tsx` (the two
  "at the next navigation" cases become "when the person comes back to the tab", plus "moving between pages does not
  request the list again") (US5-1 to US5-3).

---

## Phase 6: User Story 6 - The README describes the app as it is (P3)

- [X] T015 [US6] `README.md`: current routes (including `/languages/:code`, `/library`, `/ui-text`, the requirements
  screens; Graphemes, Words and Manifests as redirects), no operation count, chunk groups in `vite.config.ts` (not the
  missing `src/app/chunkGroups.ts`). Test in `src/app/docs.spec.ts`: every `src/…` path the README names exists
  (US6-3).

---

## Phase 7: Polish & living documents

- [X] T016 Update `docs/specs/UISPEC.md`: S2-adjacent start-up failure (S3), S6/S7/S8/S9 language form, §3.2 user card
  role name, S20/S26/S29 retry, S28 text, §7.3 guard, §7.4, S30 refresh; version, date, change log.
- [X] T017 Update `docs/specs/DEVSPEC.md`: start-up sequence (§5), route table (§7), current language (§11), languages
  (§12.2), requirements/apps guard (§19, §20.2), tokens (§22), users (§23), error handling (§28); version, date,
  change log.
- [X] T018 Update `docs/specs/TESTSPEC.md`: inventory counts for the changed and new spec files and the sections that
  describe them; version, date, change log.
- [X] T019 Update `CHANGELOG.md` under `[Unreleased]` → Fixed, with a link to this folder.
- [ ] T020 Generate `specs/077-web-screen-fixes/test-plan.md` from `.specify/templates/test-plan-template.md`, with
  coverage from `npm run test:coverage` and the `npm run verify` result (final task).

## Phase 9: Fixes from the end-of-branch gate

- [X] T021 Fix T008's accessibility check: `src/app/a11y.spec.tsx` waited for an h2 that the language form page no
  longer has (the full gate's only failures: the editor form at `/languages/new` and `/languages/sw/edit`).
- [X] T022 Fix T005's two lint warnings (`react(only-export-components)`): move the context and hooks of
  `src/shared/ui/unsaved-changes.tsx` into `src/shared/ui/unsaved-changes-context.ts`, as `confirm-context.ts` does.

`docs/specs/PRD.md` is unchanged: the web app delivers the same requirement ids (R-46 is already listed).

> Constitution: each task above is delivered as exactly **one commit** (`<type>(web-screen-fixes): <TaskID> <summary>`).

---

## Dependencies & Execution Order

- Stories are independent, except: T006 and T007 need T005; T013 touches `UsersPage.tsx` after T004; T012's form test
  follows T008. Run in ID order.
- Polish (T016–T020) after all stories; T020 last.

## Parallel Opportunities

T002, T003, T004 (different pages); T009, T010, T011, T012 (different files). Each still gets its own commit.

## Implementation Strategy

MVP is US1 (T001–T004). Then US2, US3, US4, US5, US6, then the living documents.
