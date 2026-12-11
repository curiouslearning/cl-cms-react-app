# Implementation Plan: Link a schema app to its engine

**Branch**: `053-engine-schema-link` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/053-engine-schema-link/spec.md` (issue #53 in
curiouslearning/cl-cms-express-api, web part only)

## Summary

The API (its spec 040) stores an app's engine as `engineSlug` on `/api/apps` and changes it with
`PATCH /api/apps/{id}` (admins). The web app reads `engineSlug` in its app decoders, sends it in `apps.update`, follows
the same rules in its mock, shows an "Engine" column on the Game library list and adds an "Engine" card to the app
page, where admins pick an engine (or "Not linked") from the initialized engines and save. Moving or removing a link
asks first; a 409 `ENGINE_ALREADY_LINKED` names the app holding the engine. Details in [research.md](research.md),
the screen contract in [contracts/engine-link.md](contracts/engine-link.md).

## Technical Context

**Language/Version**: TypeScript 6 (strict), React 19

**Primary Dependencies**: MUI 9, React Router 7 (existing; no new dependency)

**Storage**: N/A (the CMS API; the in-memory mock in development and tests)

**Testing**: Jest + React Testing Library + user-event + jest-axe, colocated `*.spec.ts(x)`

**Target Platform**: Evergreen desktop browsers

**Project Type**: Single-page web app (front end only)

**Performance Goals**: No start-up cost: the code is in the lazily loaded apps section; the admin's card makes two
reads (`GET /api/engines`, `GET /api/apps`) only when an admin opens an app page.

**Constraints**: 150 kB gzip start-up budget (unchanged); fast mode per commit (user request), full `verify` at the end.

**Scale/Scope**: A handful of engines and apps; one new card, one new column, one model file.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Strict types | `engineSlug: string \| null`; the link decision is a discriminated union handled exhaustively; no `any`, no casts | Pass |
| II. Feature architecture | UI in `src/features/apps` (components + pure `model/engineLink.ts`); client in `src/shared/api`; engines read through `api.content.engines()`, no import of another feature | Pass |
| III. Colocated behaviour tests | `EngineLinkCard.spec.tsx`, `engineLink.spec.ts`, `AppListPage.spec.tsx`, `http/apps.spec.ts`, `mock/apps.spec.ts`, `schemaErrors.spec.ts`; test-first | Pass |
| IV. Green build | Fast mode per commit (requested by the user), `npm run verify` once at the end | Pass |
| V. Component-driven UI | Shared `Card`, `NativeSelect`, `Button`, `ErrorText`, `LoadFailure`, `LoadState`, confirm dialog, toast | Pass |
| VI. Accessibility | Labelled select, `aria-disabled` busy and no-change button with its reason, axe check of the card | Pass |
| VII. Simplicity | No engine-schema read (`GET /api/engines/{slug}/schema`) until a screen needs it; no create-time link | Pass |
| VIII. SDAD | Spec, plan, tasks in this folder; one commit per task; one docs task per document | Pass |
| IX. Dependencies | None added | Pass |

Post-design re-check: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/053-engine-schema-link/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/engine-link.md
├── checklists/requirements.md
├── tasks.md
└── test-plan.md          # last task
```

### Source Code (repository root)

```text
src/shared/api/
├── types.ts                  # App, AppSummary: engineSlug; AppPatch: engineSlug?
├── schemaErrors.ts (+ spec)  # engineLinkedOf(error): the 409 ENGINE_ALREADY_LINKED details
├── http/dto.ts               # decoders: engineSlug, absent → null
├── http/apps.ts (+ spec)     # update sends engineSlug when set (null included)
└── mock/apps.ts (+ spec), mock/db.ts   # AppRecord.engineSlug?; the API's link rules
src/test/contractFixtures.ts  # appSummaryJson/appJson carry engineSlug
src/features/apps/
├── model/engineLink.ts (+ spec)          # picker options and the save decision (pure)
└── components/
    ├── EngineLinkCard.tsx (+ spec)       # the Engine card (S14)
    ├── AppDetailPage.tsx                 # renders the card
    └── AppListPage.tsx (+ spec)          # Engine column (S13)
```

**Structure Decision**: everything stays inside the `apps` feature and the shared API client. Shared files the
parallel work also touches (router, navigation, the HTTP client index, the mock data index) are not changed.

## Complexity Tracking

No violations.
