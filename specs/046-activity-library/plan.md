# Implementation Plan: Activity library page

**Branch**: `046-activity-library` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/046-activity-library/spec.md`

## Summary

A read-only page, **Activity library** (`/activity-library`, first item of the "Games" menu group), shows the API's
three-tier tree (engine → book → language, or engine → language for a game) beside a detail panel for the picked
node: an engine's settings, versions and requirements list in force; a book's core versions and its own list; a
language tier's versions, its language app and the library check. A new client namespace `CmsApi.activityLibrary`
reads the three merged `/api/activity-library` routes; the mock builds the same answers from its engines, books,
uploads, requirement lists and language apps. Nothing is deleted: the trial requirements screens stay until #75.

## Technical Context

**Language/Version**: TypeScript 5 (strict, as configured), React 19

**Primary Dependencies**: MUI 9, React Router 7 (library mode); no new dependency

**Storage**: N/A (reads the CMS API; the mock is in memory)

**Testing**: Jest + React Testing Library + user-event + jest-axe; `fakeFetch` for the HTTP client

**Target Platform**: evergreen browsers (the CMS web app)

**Project Type**: web single-page app (front end only)

**Performance Goals**: the page is a lazy section; the start-up bundle stays ≤ 150 kB gzip (gate 5)

**Constraints**: read-only for every role; keep edits to shared files (router, menu, HTTP index, mock index) to a few
added lines, since other branches change the same files in parallel

**Scale/Scope**: tens of engines, a handful of books each, tens of languages per tier

## Constitution Check

| Principle | How the plan meets it |
|---|---|
| I Strict types | Decoders produce typed answers; unions (`kind`, check status, app state) handled exhaustively |
| II Feature architecture | New `src/features/activity-library/{components,model,index.ts}`; the client in `src/shared/api`; nothing imports another feature's internals (the check view is the feature's own, not `requirements` internals) |
| III Colocated specs, test first | `http/activityLibrary.spec.ts`, `mock/activityLibrary.spec.ts`, `model/activityLibrary.spec.ts`, `components/ActivityLibraryPage.spec.tsx`; each written and seen failing first |
| IV Green build | Fast mode per commit (lint, typecheck, touched specs), as the user asked; one full `npm run verify` at the end of the branch |
| V Component-driven UI | `PageHeader`, `SectionCard`, `ListDetailLayout`, `StatusChip`, `LoadFailure`, shared `Table`; theme only |
| VI Accessibility | Tree as nested lists of links with `aria-current`; detail panel `aside` named "Details"; jest-axe on the page with each tier picked and in `a11y.spec.tsx` |
| VII Simplicity & performance | A lazy section with its own loader and prefetch target; `useAsync` for data, no new state layer |
| VIII Spec-driven | This folder; one commit per task; QA pass after implementing |
| IX Dependencies | None added |

Gate: pass. Post-design re-check: pass (no new library, no new shared primitive).

## Project Structure

### Documentation (this feature)

```text
specs/046-activity-library/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/activity-library-client.md
├── checklists/requirements.md
├── tasks.md
└── test-plan.md          # last task
```

### Source Code

```text
src/shared/api/
├── types.ts                        # + Activity* types
├── CmsApi.ts                       # + ActivityLibraryApi, CmsApi.activityLibrary
├── sessionGuard.ts                 # + one line
├── http/activityLibrary.ts (+spec) # the three reads and their decoders
├── http/requirements.ts            # exports its app-check decoder for reuse
├── http/languageApps.ts            # exports its problem and pack decoders for reuse
├── http/createHttpApi.ts (+spec)   # + one line; the member count
├── mock/activityLibrary.ts (+spec) # the reads from the mock's data
├── mock/requirements.ts            # exposes the lists in force and the app check to the mock above
└── mock/createMockApi.ts           # + wiring
src/features/activity-library/
├── index.ts
├── model/activityLibrary.ts (+spec) # labels, the pick in the address, summaries (pure)
└── components/
    ├── ActivityLibraryPage.tsx (+spec)
    ├── ActivityTree.tsx
    ├── EngineDetail.tsx, BookDetail.tsx, LanguageDetail.tsx
    └── VersionsTable.tsx, LibraryCheck.tsx
src/app/routes.tsx, pages/lazyPages.ts, pages/sectionLoaders.ts   # + route and lazy page
src/build/prefetchManifest.ts                                       # + prefetch target
src/features/auth/model/permissions.ts                              # + menu item
```

**Structure Decision**: one new feature folder; the client and mock in `src/shared/api` beside the other namespaces.

## Complexity Tracking

No violations. One deliberate duplication: the library check table repeats a few labels of the `requirements`
feature (asset type names, status tones) instead of importing that feature's internals, which Principle II forbids
and which #75 retires.
