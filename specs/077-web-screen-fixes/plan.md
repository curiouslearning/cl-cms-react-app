# Implementation Plan: Small web screen fixes

**Branch**: `077-web-screen-fixes` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/077-web-screen-fixes/spec.md` (issue
curiouslearning/cl-cms-express-api#77, R-46)

## Summary

Six small fixes across the shell and several sections: a start-up failure page instead of an endless "Loading the CMS…";
"Try again" on three pages that had a dead-end load error; an unsaved-changes guard that covers the sidebar, the
navigation drawer and browser Back/Forward on the two builder pages; the add and edit language forms as pages of their
own; corrected wording (MCP endpoint, old section names, the language-code message, role names); the current-language
list no longer refetched on every navigation; and a README that matches the app. The approach reuses what exists
(`LoadFailure`, `useConfirm`, `PageHeader`, the route table) and adds one small shared module for the guard.

## Technical Context

**Language/Version**: TypeScript (strict, constitution I), React 19

**Primary Dependencies**: existing only: MUI 9, React Router 7 in declarative mode (`BrowserRouter` + `useRoutes`).
No new library.

**Storage**: N/A (no new stored data; `history.state` carries one extra marker while a page has unsaved edits)

**Testing**: Jest + React Testing Library + `user-event` + `jest-axe`, colocated `*.spec.ts(x)`

**Target Platform**: evergreen browsers

**Project Type**: single-page web app (`src/app`, `src/features/*`, `src/shared/*`)

**Performance Goals**: start-up JS stays ≤ 150 kB gzip (gate 5). The start-up failure page reuses code already in the
start-up set (theme, `Button`, `RouteErrorPage`'s text), so it adds well under 1 kB. The guard lives in the lazily loaded
shell.

**Constraints**: no data router (spec 004, T039: about 16.6 kB more at start-up), so React Router's `useBlocker` is not
available; Back is guarded with a history entry of our own (research R2).

**Scale/Scope**: about 15 source files, 6 user stories.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Strict types | No `any`, no casts without a comment; `history.state` is read as `unknown` and narrowed | ✅ |
| II. Feature architecture | Guard in `src/shared/ui/unsaved-changes.tsx` (two features use it: `apps`, `requirements`); role names in `src/features/auth/model/permissions.ts` exported through `@/features/auth`; language form stays in `src/features/languages` | ✅ |
| III. Colocated behaviour tests | Each change gets `it(...)` cases worded from the acceptance scenarios, written first and seen failing | ✅ |
| IV. Green build | Fast mode per commit (user's instruction): lint, typecheck, touched specs; full `npm run verify` at the end of the branch | ✅ (fast mode) |
| V. Component-driven UI | MUI and shared blocks only (`PageHeader`, `LoadFailure`, `Card`) | ✅ |
| VI. Accessibility | One `h1` per language-form page; retry buttons named by what they retry; the guard reuses the accessible confirm dialog; `a11y.spec.tsx` keeps covering the pages | ✅ |
| VII. Simplicity and performance | No router change, no new state library; start-up stays within budget | ✅ |
| VIII. Spec-driven | This folder; one commit per task; living documents updated as the last tasks | ✅ |
| IX. Dependencies | None added | ✅ |

Re-checked after Phase 1 design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/077-web-screen-fixes/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/requirements.md
├── tasks.md
└── test-plan.md        # last task
```

No `contracts/`: the change adds no API call and no new route; the screen wording is listed in the spec (User Story 4,
FR-002) and goes into UISPEC.

### Source Code (repository root)

```text
src/main.tsx                                 # renders StartupFailure when createApi rejects
src/app/pages/RouteErrorPage.tsx             # + StartupFailure (router-free full-page message)
src/app/routes.tsx                           # language form routes become siblings of the list
src/app/layout/SignedInShell.tsx             # + UnsavedChangesProvider
src/app/layout/SideNav.tsx                   # sidebar/drawer links ask before leaving unsaved edits
src/app/layout/SidebarUserCard.tsx           # role name
src/shared/ui/unsaved-changes.tsx            # NEW: provider, useUnsavedChanges, useLeaveGuard
src/features/apps/components/SchemaBuilderPage.tsx
src/features/requirements/components/RequirementsBuilderPage.tsx
src/features/inventory/components/InventoryPage.tsx     # LoadFailure
src/features/upload/components/UploadPage.tsx           # LoadFailure
src/features/users/components/UsersPage.tsx             # LoadFailure, role names
src/features/auth/model/permissions.ts                  # roleLabel
src/features/languages/components/{LanguagesPage,LanguageForm,LanguagePage}.tsx, outlet.ts (removed)
src/features/languages/model/languageRules.ts
src/features/current-language/components/CurrentLanguageProvider.tsx
src/features/tokens/components/TokensPage.tsx
src/features/words/components/SegmentBuilder.tsx
src/features/publish/model/rollbackOutcome.ts
README.md
```

**Structure Decision**: the existing single-app layout; no new feature folder. The guard is shared code because two
features (`apps`, `requirements`) and the shell use it.

## Complexity Tracking

No violations to justify.
