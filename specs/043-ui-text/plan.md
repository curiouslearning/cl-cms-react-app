# Implementation Plan: UI text page

**Branch**: `issue-43` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/043-ui-text/spec.md` (Git Issue #43, F4)

## Summary

A new feature folder, `src/features/ui-text/`, holds the UI text page (`UiTextPage`: Strings and Audit tabs), its two
dialogs (`ImportDialog`, `UiTextDialog` with the review and the recording) and the audit panel, with pure rules in
`model/uiText.ts`. The client gets a `uiTexts` namespace (`src/shared/api/http/uiTexts.ts`, types in `types.ts`, a
`text()` call on the transport for the download) and the mock a matching one (`src/shared/api/mock/uiTexts.ts`). The
page is a lazy section at `/ui-text` in the "Language library" group, carrying its own language picker like the
Library page.

## Technical Context

**Language/Version**: TypeScript (strict), React 19

**Primary Dependencies**: Vite, React Router 7, MUI (existing); none added

**Storage**: none (the API); the mock in memory

**Testing**: Jest, React Testing Library, `user-event`, `jest-axe`; the HTTP client over `fakeFetch`; the mock API

**Target Platform**: desktop browsers (staff)

**Project Type**: single-page web app

**Constraints**: start-up JavaScript ≤ 150 kB gzip; the page loads lazily

**Scale/Scope**: 139 strings per language; a handful of languages

## Constitution Check

| Principle | Check |
| --- | --- |
| I. Strict types | Types in `src/shared/api/types.ts` (`UiText`, `UiTextState`, `UiTextAudit`, `UiTextImport`, `UiTextExport`, `UiTextInput`, `UiTextPatch`, `UiTextStrings`); decoders in `http/uiTexts.ts` refuse an unknown state; `RowState` and `Show` are unions. ✅ |
| II. Feature architecture | New `src/features/ui-text/` with `index.ts` exporting the page only; components and `model/`; the client and mock in `src/shared/api/{http,mock}`; the route, menu item, lazy loader and prefetch target in `src/app/` and `src/build/`. ✅ |
| III. Colocated behaviour tests | `UiTextPage.spec.tsx` (the page with the dialogs and the audit it composes), `http/uiTexts.spec.ts`, `mock/uiTexts.spec.ts`, and, added before the commits, `model/uiText.spec.ts` (T002) and a `ui_text` snapshot case in `http/libraryDto.spec.ts` (T001); the app-level specs list the new route (`a11y`, `navLabels`, `breadcrumbs`, `prefetch`, `permissions`, `SideNav`, `TopBar`). ⚠️ see Complexity Tracking |
| IV. Green build | `npm run verify` at every task commit (lint, typecheck, tests, build, size); no fast mode. Docs-only commits don't re-run it (Bernhard's yes, 2026-12-10). ✅ |
| V. MUI + theme | `PageHeader`, `Tabs`, `Table`, `StatusChip`, `FilterBar` with `ToggleButton`, `Button`, the shared dialog, confirm and toast; theme colours only. ✅ |
| VI. Accessibility | The page is in `a11y.spec.tsx` for all roles; its spec runs axe on the list, the import preview, the states, the review and the audit. States are words on chips, never colour alone; counts in the audit are buttons named "Show the 3 draft strings in French"; tabs and panel are linked. ✅ |
| VII. Simplicity & performance | Two `useAsync` reads per language; no polling; the section chunk is lazy and prefetched like the others. ✅ |
| VIII. Spec-driven | This folder; one commit per task. ⚠️ order, see Complexity Tracking |
| IX. Dependencies | None added. ✅ |

**Target folder**: `src/features/ui-text/` (new), plus wiring in `src/app/`, `src/build/`, `src/features/auth/model/`
and `src/shared/api/`.

## Project Structure

### Documentation (this feature)

```text
specs/043-ui-text/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/
│   └── requirements.md
└── test-plan.md        (T008, last)
```

The contract is the API's (`cl-cms-express-api` `specs/043-ui-text/contracts/ui-text-api.md` and `docs/openapi.yaml`);
it is not copied here.

### Source Code (repository root)

```text
src/shared/api/types.ts, CmsApi.ts, sessionGuard.ts                       the uiTexts namespace (T001)
src/shared/api/http/uiTexts.ts (+ spec), createHttpApi.ts (+ spec), transport.ts (text), libraryDto.ts   (T001)
src/shared/api/mock/uiTexts.ts (+ spec), createMockApi.ts, db.ts, seed.ts, library.ts, lexicon.ts       (T001)
src/features/ui-text/
├── index.ts
├── components/UiTextPage.tsx (+ spec), ImportDialog.tsx, UiTextDialog.tsx, UiTextAuditPanel.tsx, ExactText.tsx
└── model/uiText.ts (+ spec)                                               (T002)
src/app/routes.tsx, pages/lazyPages.ts, pages/sectionLoaders.ts, layout/TopBar.tsx                      (T002)
src/features/auth/model/permissions.ts, src/build/prefetchManifest.ts                                   (T002)
```

**Structure Decision**: a feature of its own, not a tab of `library`: the page has its own route, menu item and
rules, and the Library page's asset model (tabs, filters, detail panel) doesn't fit UI text.

## Complexity Tracking

| Item | Why | Simpler alternative rejected because |
|---|---|---|
| The code was built before this spec | Issue #43 was built with Bernhard in pieces (2026-12-09 and 2026-12-10), each tried in the browser, before the SDAD rules landed on `main` (`2f6bcd6`). This spec, the plan and the tasks are written from that code, which is committed task by task after them; red is shown by running each task's new specs on the tree before it. | Rebuilding from the spec would redo accepted work. |
| `model/uiText.spec.ts` added after the page spec | The pure rules (`rowsOf`, `showOf`, `placeholdersOf`, `parseStrings`, `count`) were tested only through the page. Principle III asks for `model/` functions to be tested through their inputs and outputs. | Leaving them to the page spec would hide which rule broke. |
| The dialogs and the audit panel have no spec file of their own | The page composes them and its spec drives them as a person would (open, type, save, approve, pick a count). | Splitting the same cases into three more files would repeat the page's set-up with no case the page spec lacks. |
| The spec merged ahead of the code | This folder merged into `main` on its own on 2026-12-10, before the code. The code follows from the same branch, one commit per task with its `[X]` in tasks.md, on top of that merge. | Taking the spec back out of `main` to merge it again with the code would rewrite `main`. |
