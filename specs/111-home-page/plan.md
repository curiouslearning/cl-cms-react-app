# Implementation Plan: Home page, what needs attention

**Branch**: `111-home-page` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/111-home-page/spec.md`

## Summary

A read-only page, **Home** (`/`, the first menu item, above the groups, every role), shows what needs attention in
one read of the API's merged `GET /api/home/summary` (API DEVSPEC section 38, R-51): four counts, a "Needs attention"
list with a link per item to the page that fixes it, a Publish card and a language readiness table. A new client
namespace `CmsApi.home` reads and decodes the summary; the mock builds the same answer from its own languages,
library, UI text audit, language apps, requirement checks and revisions. `/` stops redirecting to `/languages`; the
sign-in landing (which returns to `/`) therefore lands on Home. The page is laid out after the design canvas's
"Home" screen (`Main` on "CL CMS UI"), in the theme's tokens only.

## Technical Context

**Language/Version**: TypeScript 5 (strict, as configured), React 19

**Primary Dependencies**: MUI 9, React Router 7 (library mode); no new dependency

**Storage**: N/A (reads the CMS API; the mock is in memory)

**Testing**: Jest + React Testing Library + user-event + jest-axe; `fakeFetch` for the HTTP client; the contract
fixture check (`src/test/contractFixtures.spec.ts`) for the new `homeSummaryJson` fixture

**Target Platform**: evergreen browsers (the CMS web app)

**Project Type**: web single-page app (front end only)

**Performance Goals**: one request for the whole page; the page is a lazy section and the start-up bundle stays
≤ 150 kB gzip (gate 5)

**Constraints**: read-only for every role; theme tokens only (no literal colours); every failure the summary can carry
(a language's `failed` parts, `library: null`, `uiText: null`, `pending: null` with `pendingError`, `live: null`,
an unknown app problem code) said in words; keep edits to shared files (router, menu, HTTP and mock index) small

**Scale/Scope**: tens of languages, a handful of apps each; the attention list is not capped

## Constitution Check

| Principle | How the plan meets it |
|---|---|
| I Strict types | Decoder gives a typed `HomeSummary`; the unions (`status`, `change`, `failed` parts, check `status`, app problems) handled exhaustively with `never` checks |
| II Feature architecture | New `src/features/home/{components,model,index.ts}`; the client in `src/shared/api`; the problem and status words are the feature's own (as `publish` has its own `problemText`), so no other feature's internals are imported |
| III Colocated specs, test first | `http/home.spec.ts`, `mock/home.spec.ts`, `model/homeWords.spec.ts`, `components/HomePage.spec.tsx`, plus the menu, route, breadcrumb, prefetch and a11y specs; each written and seen failing first |
| IV Green build | Fast mode per commit (typecheck, lint, touched specs), as the user approved; one full `CI=true npm run verify` at the end of the branch |
| V Component-driven UI | `PageHeader`, `SectionCard`, `StatusChip`, `LoadFailure`, `LoadState`, `RouterLink`, `Button asChild`, shared `Table`; theme tokens (`divider`, `rowDivider`, `info.main`, `status.*`) only |
| VI Accessibility | One `h1`, an `h2` per card (each `section` named by it), the counts and attention items as lists, links with distinct names, the readiness bars hidden from assistive tech with the percentage as text; jest-axe in the page spec and `/` in `a11y.spec.tsx` for each role |
| VII Simplicity & performance | A lazy section with its own loader and prefetch key; `useAsync` for data, no new state layer |
| VIII Spec-driven | This folder; one commit per task |
| IX Dependencies | None added |

Gate: pass. Post-design re-check: pass (no new library, no new shared primitive).

## Project Structure

### Documentation (this feature)

```text
specs/111-home-page/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/home-client.md
├── checklists/requirements.md
├── tasks.md
└── test-plan.md          # at the end
```

### Source Code (repository root)

```text
src/shared/api/
├── CmsApi.ts                    # + HomeApi, CmsApi.home
├── types.ts                     # + HomeSummary and its parts
├── sessionGuard.ts              # + home
├── http/home.ts (+ .spec.ts)    # GET /api/home/summary, decoded
├── http/createHttpApi.ts (+ spec member count)
├── mock/home.ts (+ .spec.ts)    # the summary from the mock's data
├── mock/createMockApi.ts        # + home
├── mock/library.ts, uiTexts.ts, revisions.ts   # export the pure helpers the summary reuses
src/test/contractFixtures.ts (+ contract/openapi-schemas.json refreshed from the API's develop)
src/features/home/
├── index.ts
├── model/homeWords.ts (+ .spec.ts)     # counts' notes, attention items, readiness cells, publish lines
└── components/HomePage.tsx (+ .spec.tsx) and its parts
src/features/auth/model/permissions.ts  # Home item and an unlabelled first group
src/app/routes.tsx, pages/lazyPages.ts, pages/sectionLoaders.ts, layout/SideNav.tsx, layout/breadcrumbs.ts
src/build/prefetchManifest.ts
```

**Structure Decision**: a new feature folder `src/features/home`, following `activity-library`.

## Complexity Tracking

No violations.
