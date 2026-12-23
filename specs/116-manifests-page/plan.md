# Implementation Plan: Manifests page, the next part

**Branch**: `116-manifests-page` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/116-manifests-page/spec.md`

## Summary

`ManifestsPage` becomes the parent route of `/manifests`: a page header ("Manifests", "New manifest" for editors) and
two panels, the grouped list (links) and an `<Outlet>`; the index child says to choose a manifest, `:id` renders
`ManifestPage`, now a panel with an `h2` header. The list is read once by the parent and passed to the child through the
outlet context (`reloadList`), read again after each write. Five client methods are added for the routes #123 left
unused; the detail gains "Edit name and description", "Delete manifest", and per game "Switch on/off", "Rename",
"Move up/down"; a new card reads `requirements.languageAssets(langCode)`.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19

**Primary Dependencies**: MUI 9, React Router 7 (library mode); no new dependency

**Storage**: N/A (the CMS API; the mock is in memory)

**Testing**: Jest + React Testing Library + user-event + jest-axe; `fakeFetch` for the HTTP client

**Target Platform**: evergreen browsers

**Project Type**: web single-page app (front end only)

**Performance Goals**: the list read once per visit to the section; a manifest adds its own read, the asset set and
(editors) the content versions; a lazy section, start-up JS ≤ 150 kB gzip

**Constraints**: only routes in the API's `docs/openapi.yaml` on `develop` (`dcdd7c1`); theme tokens only; one write at
a time; files of the upload screen (#148, #150) untouched

**Scale/Scope**: tens of manifests, tens of games each

## Constitution Check

| Principle | How the plan meets it |
|---|---|
| I Strict types | New decoders and inputs typed; purpose and group handled exhaustively |
| II Feature architecture | All UI in `src/features/manifests`; client in `src/shared/api`; no other feature imported but through `index.ts` |
| III Colocated specs, test first | Each task's cases first, seen failing |
| IV Green build | Fast mode per commit; CI is the full run |
| V Component-driven UI | `PageHeader`, `SectionCard`, `Table`, `StatusChip`, `Dialog`, `Input`, `Textarea`, `NativeSelect`, `useConfirm`, `useToast` |
| VI Accessibility | One `h1`; the list a named `nav` of links with `aria-current`; every button named after its game; jest-axe on the page and each dialog |
| VII Simplicity & performance | No new state layer: `useAsync` and the outlet context; the section stays lazy |
| VIII Spec-driven | This folder; one commit per task |
| IX Dependencies | None added |

Gate: pass. Post-design re-check: pass.

## Project Structure

```text
src/shared/api/{types.ts,CmsApi.ts,http/gameManifests.ts,mock/gameManifests.ts}
src/features/manifests/
  components/ManifestsPage.tsx        # parent: header, list panel, outlet
  components/ManifestList.tsx         # the grouped list
  components/ManifestPage.tsx         # the selected manifest (panel)
  components/ManifestGames.tsx        # games table (+ switch, rename, move)
  components/ManifestDialogs.tsx      # new manifest, name and description, game title
  components/LanguageAssetsCard.tsx   # "Language library assets delivered"
  model/manifestWords.ts, model/manifestList.ts, model/deliveredAssets.ts
src/app/routes.tsx                    # nested routes
```

## Complexity Tracking

None.
