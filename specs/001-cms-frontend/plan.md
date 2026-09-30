# Implementation Plan: CMS Frontend Migration

**Branch**: `001-cms-frontend` | **Date**: 2026-09-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-cms-frontend/spec.md`

## Summary

Rebuild the Curious Reader admin CMS (today one server-rendered page, `server/adminUi.ts` in `Curious-Learning-Deploy`)
as a React 19 single-page app with one address per section, using React Router v7 in data-router (library) mode. All
data flows through one typed contract, `CmsApi`, in `src/shared/api`. Its in-memory mock implementation is seeded with
realistic data and chosen at startup by `VITE_API_MODE`. The real HTTP implementation, which another agent is writing,
plugs into the same factory and needs no page changes. Each section is a feature slice under `src/features/`, and each
one is tested by `*.spec.tsx` files beside their targets.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict, per Constitution I), React 19.2

**Primary Dependencies**: React Router 7.18 (`react-router`), shadcn/ui primitives (`@radix-ui/react-dialog`,
`@radix-ui/react-alert-dialog`), Tailwind CSS v4, lucide-react

**Storage**: none in the browser. The mock keeps state in memory for the lifetime of the page.

**Testing**: Jest 30 + jsdom through babel-jest, React Testing Library, user-event, jest-dom. Colocated
`*.spec.ts(x)` files (Constitution III, v2.0.0).

**Target Platform**: evergreen desktop browsers used by Curious Learning staff. The layout collapses for narrow screens,
as the current page does below 760 px.

**Project Type**: single-page web application (frontend only)

**Performance Goals**: first route interactive in under 2 s on a normal laptop. Split the bundle per route with
`React.lazy` if the entry chunk goes over 150 kB gzip (Constitution VII).

**Constraints**: no server is needed in mock mode. All permission gates are enforced client-side for UX only, because
the server remains the authority. WCAG 2.2 AA.

**Scale/Scope**: 9 sections and sub-views, about 30 API operations, 3 roles.

### New dependencies (Constitution IX)

| Library | Version | Problem solved | Alternatives considered (incl. DIY / existing deps) | Runtime or dev | Size (gzip) | License |
| ------- | ------- | -------------- | --------------------------------------------------- | -------------- | ----------- | ------- |
| `react-router` | 7.18.4 | URL routing, nested layouts, route guards, history, `createMemoryRouter` for tests | DIY on `history`/`popstate` (nested layouts, params, relative links, focus and scroll are a lot to maintain); TanStack Router (heavier, less familiar, rejected by the user); v8.4 (newest major, but the user chose v7, and 7.18.x still gets patches) | runtime | ~20 kB for the used subset (tree-shaken) | MIT |
| `@radix-ui/react-dialog` | 1.1.x | Accessible modal dialogs (focus trap, Escape, `aria-modal`) for the token reveal, version notes and game preview | Native `<dialog>` (inconsistent focus return and no scroll lock in jsdom tests); DIY focus trap (error-prone) | runtime | ~6 kB | MIT |
| `@radix-ui/react-alert-dialog` | 1.1.x | Confirmation dialogs that replace `window.confirm` (FR-009), with alert semantics and no dismissal on an outside click | Reusing Dialog with `role="alertdialog"` (loses the Cancel-focus default and the outside-click guard); `window.confirm` (untestable, not styleable, blocks the thread) | runtime | ~1 kB on top of Dialog | MIT |

The shadcn/ui components `dialog`, `alert-dialog`, `input`, `label`, `card`, `badge`, `table`, `select` (a native
select styled with Tailwind, no Radix) and `textarea` are added through the shadcn CLI or copied from its registry. Only
the two Radix packages above are new runtime dependencies. A global state library, a data-fetching library and a toast
library are **not** added. Data loading uses a small `useAsync` hook, and toasts use a DIY `aria-live` region (research
§R4 and §R5).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | How this plan complies |
| --------- | ------ | ---------------------- |
| I. Strict type safety | ✅ | No `any`. API DTOs use string-literal unions (`Role`, `Channel`, `ItemKind`...) with exhaustive `switch`. JSON from the real server is `unknown` until the HTTP layer narrows it (the other agent's job; the contract documents it). |
| II. Feature-driven architecture | ✅ | `src/app` = router, providers and layout. Features: `auth`, `languages`, `inventory`, `preview`, `manifests`, `upload`, `publish`, `tokens`, `users`, each with `components/`, `model/`, `api/` and `index.ts`. The contract and the mock live in `src/shared/api` because every feature consumes the same DTOs (a second consumer exists). `shared/` never imports `features/`. |
| III. Colocated spec tests | ✅ | Each page, component, model and hook has `<name>.spec.ts(x)` beside it. `it(...)` names follow the acceptance scenarios. Tests render through `createMemoryRouter` and the mock API with no delay. |
| IV. Green build | ✅ | Each task commit runs `npm run verify`. |
| V. Component-driven UI | ✅ | shadcn/ui primitives in `src/shared/ui`, Tailwind tokens from `src/index.css`, `cn()`. No hex colors. Status colors are added as theme tokens (`--success`, `--warning`). |
| VI. Accessibility first | ✅ | Nav is a `<nav>` with `aria-current="page"` via `NavLink`. Dialogs come from Radix. The toast region and delivery banner are `role="status"`. The inventory tree uses `<details>/<summary>`. Every control is labelled. |
| VII. Simplicity & performance | ✅ | The spec needs routing (FR-001), so the router is justified. No global store: React context for the session, API, toasts and confirm. Lazy route splitting only if the size budget is exceeded. |
| VIII. Spec-driven | ✅ with note | specify → plan → tasks → analyze → implement. **Deviation**: Principle VIII asks for human review of the spec and plan before implementation starts. On 2026-09-30 the user told the agent to run the Spec Kit skills itself, so the review happens at commit and PR level. See Complexity Tracking. |
| IX. Dependency discipline | ✅ | Three runtime additions, justified in the table above and recorded in CHANGELOG. React Router was added to the Technology Stack by constitution amendment 2.0.0. |

**Post-design re-check (after Phase 1)**: still passing. The data model and contracts add no dependencies. The
`shared/api` placement is justified above.

## Project Structure

### Documentation (this feature)

```text
specs/001-cms-frontend/
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1: DTOs and state rules
├── quickstart.md        # Phase 1: run and validate
├── contracts/
│   ├── cms-api.md       # CmsApi contract: the seam for the HTTP agent
│   └── routes.md        # URL map and route guards
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── main.tsx                         # createApi(import.meta.env) → <App api={…} />
├── app/
│   ├── App.tsx                      # Providers + <RouterProvider>
│   ├── routes.tsx                   # route objects (shared by the browser router and tests)
│   ├── layout/AppLayout.tsx         # header, side nav, delivery banner, <Outlet>
│   ├── layout/SideNav.tsx
│   ├── pages/NotFoundPage.tsx
│   └── test/renderApp.tsx           # test helper: memory router + mock API
├── features/
│   ├── auth/            # SessionProvider, useSession, SignInPage, RequireSession, RequireRole, model/permissions.ts
│   ├── languages/       # LanguagesPage, LanguageForm, model/languageRules.ts
│   ├── inventory/       # InventoryPage, InventoryTree, ItemLine, NotesDialog, model/buildTree.ts, model/format.ts
│   ├── preview/         # PreviewDialog, model/previewLog.ts
│   ├── manifests/       # ManifestListPage, ManifestEditorPage, LanguageChecklist, EntryList, model/*.ts
│   ├── upload/          # UploadPage + one card per form, model/uploadRules.ts
│   ├── publish/         # DeliveryBanner, PublishPage, ChangesList, model/deliveryModel.ts, useDeliveryStatus
│   ├── tokens/          # TokensPage, TokenRevealDialog, model/tokenRules.ts
│   └── users/           # UsersPage
├── shared/
│   ├── api/
│   │   ├── types.ts                 # DTOs (data-model.md)
│   │   ├── CmsApi.ts                # the contract (contracts/cms-api.md)
│   │   ├── errors.ts                # ApiError, SessionExpiredError, sessionEvents
│   │   ├── ApiProvider.tsx          # context + useApi()
│   │   ├── createApi.ts             # VITE_API_MODE switch: 'mock' | 'http'
│   │   ├── http/createHttpApi.ts    # placeholder the HTTP agent replaces
│   │   └── mock/                    # seed.ts, db.ts, createMockApi.ts, controls.ts
│   ├── hooks/useAsync.ts
│   ├── lib/utils.ts, lib/format.ts  # cn(), fmtBytes, fmtTime, relativeDays
│   └── ui/                          # shadcn: button, input, label, card, badge, table, dialog, alert-dialog,
│                                    #          native-select, textarea; plus toaster.tsx, confirm.tsx
└── test/setup.ts
public/mock-preview.html             # demo "game" used by the preview dialog in mock mode
```

**Structure Decision**: single frontend project. Features map one-to-one to the old page's tabs, plus `auth` and
`preview`. The API contract is shared infrastructure because every feature and both implementations use the same DTOs.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Principle VIII: no human review stop between plan and implement | On 2026-09-30 the user told the agent to run the whole Spec Kit flow itself (agent-watch run) | Stopping for review would stall the agent-watch queue. Reviewers still get one commit per task and a PR to review. |
| API contract in `shared/api` instead of per-feature `api/` folders | The mock (and later the HTTP client) must implement every operation against one consistent dataset: promoting content changes language counts, and manifests resolve against inventory | Per-feature interfaces would make the mock import feature internals (forbidden by Principle II) or duplicate the DTOs |
