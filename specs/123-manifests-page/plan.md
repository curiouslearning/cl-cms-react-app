# Implementation Plan: Manifests page

**Branch**: `123-manifests-page` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/123-manifests-page/spec.md`

## Summary

A new lazy section **Manifests** in the Release group: `/manifests` lists the API's manifests
(`GET /api/game-manifests`) and `/manifests/:id` shows one (`GET /api/game-manifests/{id}?include=checks`) with its
games, each part's pin, newer versions, problems, shipping state and asset check. Editors move a pin
(`PUT …/entries/{appKey}/pins/{kind}`), add a game (`POST …/entries`) and remove one (`DELETE …/entries/{appKey}`),
each with `expectedVersion`. The versions offered for a pin come from the content versions list the CMS already reads
(`GET /api/content-items`, `api.content.inventory()`). A new client namespace `CmsApi.gameManifests` decodes the
answers; the mock keeps manifests in its database, made from each language's app list on first read, as the API's
start-up step makes them. Content versions reads 409 `VERSION_IS_PINNED` and names the manifests.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19

**Primary Dependencies**: MUI 9, React Router 7 (library mode); no new dependency

**Storage**: N/A (the CMS API; the mock is in memory)

**Testing**: Jest + React Testing Library + user-event + jest-axe; `fakeFetch` for the HTTP client; the contract
fixture check for the new `gameManifestJson` and `gameManifestListJson` fixtures

**Target Platform**: evergreen browsers

**Project Type**: web single-page app (front end only)

**Performance Goals**: two requests for a manifest page for editors (the manifest, the content versions), one for
contributors; a lazy section, start-up JS ≤ 150 kB gzip

**Constraints**: only routes in the API's `docs/openapi.yaml` on `develop` (`820e29a`); theme tokens only; one write
at a time; the list and the detail follow the existing pages' patterns (`PageHeader`, `SectionCard`, `Table`,
`StatusChip`, `LoadFailure`, `NativeSelect`, `useConfirm`, `useToast`)

**Scale/Scope**: one manifest per language today (tens), up to 500 games a manifest (tens in practice)

## Constitution Check

| Principle | How the plan meets it |
|---|---|
| I Strict types | Decoders give typed manifests; purpose, part kind, check status and problem unions handled exhaustively |
| II Feature architecture | New `src/features/manifests/{components,model,index.ts}`; the client in `src/shared/api`; problem and check words are the feature's own; Content versions reads `VERSION_IS_PINNED` itself |
| III Colocated specs, test first | `http/gameManifests.spec.ts`, `mock/gameManifests.spec.ts`, `model/manifestWords.spec.ts`, `ManifestsPage.spec.tsx`, `ManifestPage.spec.tsx`, `useDeleteVersion` via `InventoryPage.spec.tsx`, plus menu, route, breadcrumb, prefetch and a11y specs, each seen failing first |
| IV Green build | Fast mode per commit (lint, typecheck, the touched folders' specs, the five whole-tree specs); CI on the pull request is the full run |
| V Component-driven UI | Shared building blocks and theme tokens only |
| VI Accessibility | One `h1`; tables with row headers; each select and button named after its game and part; jest-axe on both pages for every role (`a11y.spec.tsx`) and in the page specs |
| VII Simplicity & performance | A lazy section with its own loader and prefetch key; `useAsync`, no new state layer |
| VIII Spec-driven | This folder; one commit per task |
| IX Dependencies | None added |

Gate: pass. Post-design re-check: pass.

## Project Structure

### Documentation (this feature)

```text
specs/123-manifests-page/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/manifests-client.md
├── checklists/requirements.md
├── tasks.md
└── test-plan.md          # at the end
```

### Source Code (repository root)

```text
src/shared/api/
├── CmsApi.ts, types.ts, sessionGuard.ts     # + GameManifestsApi, its types, the guard
├── http/gameManifests.ts (+ spec), createHttpApi.ts (+ spec)
└── mock/gameManifests.ts (+ spec), db.ts, seed.ts, createMockApi.ts, catalog.ts (VERSION_IS_PINNED)
src/test/contract/openapi-schemas.json, src/test/contractFixtures.ts (+ spec)
src/features/manifests/
├── index.ts
├── model/manifestWords.ts (+ spec)
└── components/ManifestsPage.tsx, ManifestPage.tsx, ManifestGames.tsx, PinSelect.tsx, AddGame.tsx (+ page specs)
src/features/inventory/components/useDeleteVersion.ts       # VERSION_IS_PINNED
src/features/auth/model/permissions.ts, src/app/{routes.tsx,pages/lazyPages.ts,pages/sectionLoaders.ts,layout/SideNav.tsx}
src/build/prefetchManifest.ts, src/app/a11y.spec.tsx
```

**Structure Decision**: a feature folder like `home`, two route components in one lazy chunk.

## Complexity Tracking

None.
