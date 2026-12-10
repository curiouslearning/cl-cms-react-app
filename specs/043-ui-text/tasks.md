---

description: "Tasks for spec 043, the UI text page (React)"
---

# Tasks: UI text page (Git Issue #43)

**Input**: [spec.md](spec.md), [plan.md](plan.md); the API's `specs/043-ui-text/` and its contract

**Prerequisites**: branch `issue-43` from `origin/main` (`2f6bcd6`); the API's spec 043 on its own `issue-43` branch

**Tests**: MANDATORY (Constitution III). Every task's `it(...)` cases are run on the tree before the task and seen
failing, then pass on the task's tree.

**Written after the code**: the code was built and tried with Bernhard before this list (plan.md, Complexity
Tracking); each task is committed from it.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1 to US6)

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(ui-text): <TaskID> <summary>`, body
  `Spec: specs/043-ui-text/tasks.md#<TaskID>` and `Part of curiouslearning/cl-cms-express-api#43`.
- `npm run verify` passes at every code task commit (no fast mode). Docs-only commits (this folder, `docs/specs/`,
  `CHANGELOG.md`) don't re-run it (Bernhard's yes, 2026-12-10): no spec reads them.
- The spec artifacts are committed as `docs(ui-text): ...` before T001.

## Phase 1: Foundational (client and mock)

- [X] T001 [US1] [US2] [US3] [US4] [US5] Add the UI text API client and mock:
  - Types in `src/shared/api/types.ts`; the `UiTextsApi` namespace in `CmsApi.ts` and `sessionGuard.ts`.
  - `src/shared/api/http/uiTexts.ts` (list, create, update, remove, recordings and their address, import preview,
    import, approve, audit, export) with its decoders; `createHttpApi.ts`; `transport.ts` `text()` for a body taken
    as sent; `libraryDto.ts` decodes snapshot items of type `ui_text`.
  - `src/shared/api/mock/uiTexts.ts` with the API's rules; `createMockApi.ts`, `db.ts`, `seed.ts`, `library.ts`
    (snapshot order), `lexicon.ts` (a language with UI text can't be deleted).
  - Tests: `http/uiTexts.spec.ts` (6), `mock/uiTexts.spec.ts` (11); a new case in `http/libraryDto.spec.ts` (a
    snapshot with a `ui_text` item decodes); `createHttpApi.spec.ts`, `uploads.spec.ts` (the transport's new call).

## Phase 2: User Stories 1 to 6 - the page (P1, P2)

**Goal**: the UI text page for editors and contributors.

**Independent Test**: `UiTextPage.spec.tsx`.

- [X] T002 [US1] [US2] [US3] [US4] [US5] [US6] Add the UI text page:
  - `src/features/ui-text/`: `index.ts`, `components/UiTextPage.tsx`, `ImportDialog.tsx`, `UiTextDialog.tsx`,
    `UiTextAuditPanel.tsx`, `ExactText.tsx`, `model/uiText.ts`.
  - The route `/ui-text` (`src/app/routes.tsx`, `pages/lazyPages.ts`, `pages/sectionLoaders.ts`), the menu item
    (`src/features/auth/model/permissions.ts`), the top bar leaving its picker out (`layout/TopBar.tsx`), the
    prefetch target (`src/build/prefetchManifest.ts`).
  - Tests: `components/UiTextPage.spec.tsx` (15 cases), new `model/uiText.spec.ts` (the rules through their inputs
    and outputs); `a11y.spec.tsx`, `navLabels.spec.tsx`, `layout/breadcrumbs.spec.ts`, `prefetch.spec.ts`,
    `permissions.spec.ts`, `SideNav.spec.tsx`, `TopBar.spec.tsx` list the new page.
  - Gates: `npm run verify` and one `npm run test:coverage` (for the test plan).

**Checkpoint**: an editor imports, translates, approves, audits and downloads; a contributor reads.

## Phase 3: Living documents

- [X] T003 Update `docs/specs/PRD.md`: R-47, R-48, R-49 delivered by `ui-text`; v0.2, date, change log.
- [X] T004 Update `docs/specs/DEVSPEC.md`: lazy sections, the route and menu tables, the transport's `text()`, the
  `uiTexts` endpoints, the UI text page's behaviour, the mock; v0.3, date, change log.
- [X] T005 Update `docs/specs/UISPEC.md`: S31 UI text, S32 Import the English file, S33 A string or translation; the
  sidebar, top bar, wording and visibility tables; v0.2, date, change log.
- [X] T006 Update `docs/specs/TESTSPEC.md`: the inventory counts, the pass count from T002's run, the HTTP and mock
  tables, a section for the `ui-text` feature, the requirement coverage rows; v0.3, date, change log.

## Phase 4: Polish

- [X] T007 `CHANGELOG.md`: an entry under `[Unreleased]` → Added, with a link to this folder.
- [X] T008 `specs/043-ui-text/test-plan.md` from `.specify/templates/test-plan-template.md`, with the results of
  T002's `verify` and `test:coverage` (final task).

## Phase 5: Review

- An independent QA agent reviews the branch against this spec; its findings become new tasks (T009 onward), each its
  own commit.
- Findings for the web app (2026-12-10): QA-1 (Medium) the mock listed a translation in app-key order, not the English
  order (FR-013); QA-13 (Low) the mock made keys unlike the API's (`common.try_again` became `common-try-again`) and no
  case deleted a language holding UI text. Fixed in T009. Left as it is, with the reason in the pull request: QA-14
  (Low) edge-case messages without a test (a failed download or load, no English yet, no language to translate into),
  all of them in the code; and the mock doesn't give a deleted key's `-2`.

- [X] T009 Fix QA-1 and QA-13 in the mock (`src/shared/api/mock/uiTexts.ts`): a translation's list in the English
  order, keys as the API makes them; two cases in `mock/uiTexts.spec.ts`; the TESTSPEC counts.

## Dependencies

T001 → T002 → T003 to T006 → T007 → T008.

## Analysis (2026-12-10, after the code, before the commits)

| Requirement | Task | Specs |
|---|---|---|
| FR-001, FR-002, FR-015 (menu, picker, lazy page) | T002 | `navLabels`, `breadcrumbs`, `permissions`, `SideNav`, `TopBar`, `prefetch`, `a11y`; the size gate |
| FR-003 to FR-006 (list, exact text, import, edits, recordings) | T002 | `UiTextPage.spec.tsx` (piece 1 cases), `model/uiText.spec.ts` |
| FR-007, FR-008 (states, filter, review) | T002 | `UiTextPage.spec.tsx` (piece 2 cases) |
| FR-009 (audit) | T002 | `UiTextPage.spec.tsx` |
| FR-010 (download) | T001, T002 | `http/uiTexts.spec.ts`, `UiTextPage.spec.tsx` |
| FR-011 (contributors) | T002 | `UiTextPage.spec.tsx`, `a11y.spec.tsx` |
| FR-012 (client) | T001 | `http/uiTexts.spec.ts`, `createHttpApi.spec.ts` |
| FR-013 (mock) | T001 | `mock/uiTexts.spec.ts` |
| FR-014 (snapshot items) | T001 | `http/libraryDto.spec.ts` (the new case) |
