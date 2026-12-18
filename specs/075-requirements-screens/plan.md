# Implementation Plan: Requirements screens: tests, accessibility and where they live

**Branch**: `075-requirements-screens` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/075-requirements-screens/spec.md`

## Summary

Retire the superseded trial page S22 "Asset requirements" (`RequirementsPage`, "POC for CLT-129") with its client
call `requirements.check` and its helpers; redirect its address to the activity library; re-point the links of the
requirements screens that stay (S23 Requirement versions, S24 Edit requirements, S25 Language assets) to the activity
library, and give S25 a way in from a language tier there. Add the missing tests: a spec for `RequirementVersionsPage`,
HTTP client tests for every requirements call, and the screens that stay in the app-wide axe check. Where S23 to S25
finally live is an open product question (spec.md); they keep their routes and behaviour.

**Review changes, 2026-12-15**: George Dzavashvili decided to keep a check path, so `requirements.check` is restored
and the activity library checks any pickable language against a game or a book (spec.md US6; tasks T015 to T026,
which also carry the review's nits).

## Technical Context

**Language/Version**: TypeScript (strict), React 19

**Primary Dependencies**: MUI, react-router v7 (library mode); no new dependency

**Storage**: N/A (the API; the in-memory mock API in tests)

**Testing**: Jest + React Testing Library + user-event + jest-axe; `fakeFetch` for the HTTP client

**Target Platform**: evergreen desktop browsers (the CMS web app)

**Project Type**: web front end (single project)

**Performance Goals**: start-up JS within the 150 kB gzip budget (`npm run size`); the requirements feature stays a
lazy chunk

**Constraints**: features import each other only through `index.ts`; links between features are written as paths

**Scale/Scope**: one page removed, one redirect, four links changed or added, three spec files added or grown

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check |
|---|---|
| I. Strict types | No `any`, no `@ts-ignore`; the removed `check` call leaves `RequirementCheck` in use by `dryRun` |
| II. Feature-driven | Changes in `src/features/requirements`, `activity-library`, `inventory`; the redirect lives in `src/app/pages` (as `LibraryRedirect`), so it imports nothing from a feature and the requirements chunk stays lazy; S34 links to S25 by path |
| III. Colocated behaviour tests | New `RequirementVersionsPage.spec.tsx`, `RequirementsRedirect.spec.tsx`; grown `http/requirements.spec.ts`, `ActivityLibraryPage.spec.tsx`, `LanguageAssetsPage.spec.tsx`, `RequirementsBuilderPage.spec.tsx`, `a11y.spec.tsx`; tests of removed code removed in the same commit |
| IV. Green build | `CI=true npm run verify` before every commit |
| V. Component-driven UI | Existing shared `RouterLink`, `Button`; no new styling |
| VI. Accessibility | Every requirements screen that stays is in `a11y.spec.tsx` with zero violations |
| VII. Simplicity & performance | Removal; no new chunk; the redirect is a few lines |
| VIII. Spec-driven | This folder; one commit per task; living documents updated as the last tasks |
| IX. Dependencies | None added |

Result: pass, no violations; Complexity Tracking empty. Re-checked after Phase 1: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/075-requirements-screens/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/routes.md
├── checklists/requirements.md
├── tasks.md
└── test-plan.md          # last task
```

### Source Code (repository root)

```text
src/app/
├── routes.tsx                      # /inventory/requirements index → RequirementsRedirect
├── a11y.spec.tsx                   # S23 per role, S24 admin (+ not-authorized for user)
└── pages/
    ├── RequirementsRedirect.tsx    # new
    ├── RequirementsRedirect.spec.tsx
    └── lazyPages.ts                # RequirementsPage export removed
src/features/requirements/
├── index.ts                        # RequirementsPage export removed
├── components/
│   ├── RequirementsPage.tsx        # removed (S22)
│   ├── RequirementVersionsPage.tsx # "Activity library" link
│   ├── RequirementVersionsPage.spec.tsx  # new
│   ├── RequirementsBuilderPage.tsx # "Activity library" link
│   └── LanguageAssetsPage.tsx      # "Activity library" link
└── model/requirements.ts           # resultsPath → activityLibraryPath; uploadedBooks removed
src/features/activity-library/
├── components/LanguageDetail.tsx   # "<name>'s language assets" link
└── model/activityLibrary.ts        # languageAssetsPath
src/features/inventory/components/InventoryPage.tsx   # "Asset requirements" button removed
src/shared/api/
├── CmsApi.ts, http/requirements.ts, mock/requirements.ts   # check removed
├── http/requirements.spec.ts       # every call
└── http/createHttpApi.spec.ts      # check row removed
```

**Structure Decision**: the existing single front-end layout; no new feature folder.

## Complexity Tracking

None.
