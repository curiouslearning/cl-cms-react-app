# Implementation Plan: Inventory for Manifest v2

**Branch**: `claude/clt-215-inventory-v2-185098` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

**Input**: [spec.md](spec.md); API contract [contracts/editor-api.md](contracts/editor-api.md) (CLT-206, CLT-213).

## Summary

Hide what has no meaning in Manifest v2 and add the two v2 editor controls. Navigation drops Manifests and redirects
its URLs to `/languages`; the Users page drops "Auto-add manifest". The Content versions page drops promote/demote and
channel badges, marks the newest version per slot "goes live on next Publish", adds a "Can be played offline" switch per
engine and "Delete this version" with a live-version second step. The upload toasts lose "(development)". The API
client gains `Engine.cacheable`, `content.setCacheable` and `content.deleteVersion` (HTTP and mock). The hidden code
stays for CLT-221.

## Technical Context

**Language/Version**: TypeScript 5 (strict, Constitution I), React 19

**Primary Dependencies**: MUI 9 (`@mui/material`: `Switch`, `FormControlLabel`), react-router 7. No new dependency.

**Storage**: N/A (the mock keeps engines, items and the live revision's item ids in memory)

**Testing**: Jest + jsdom, React Testing Library, `user-event`, `jest-axe`; `fakeFetch` for the HTTP client

**Target Platform**: evergreen browsers (the CMS web app)

**Project Type**: web front end (single project)

**Performance Goals**: no start-up cost: Inventory, Upload and Users are lazy pages; the manifests chunk becomes
unreachable from the router (start-up JS can only shrink)

**Constraints**: `PATCH` body carries only `cacheable`; `force=true` only after the editor chose "Delete anyway"

**Scale/Scope**: three pages touched (Inventory, Users, Upload), navigation and routes, two API methods

## Constitution Check

| Principle | Check |
| --- | --- |
| I. Strict types | `DeleteVersionResult` is a discriminated union (`deleted` / `deleted-live`); `cacheable` decoded with `withDefault`; `VERSION_IS_LIVE` read from `ApiError.code`. ✅ |
| II. Feature architecture | Inventory changes in `src/features/inventory/` (`model/newestVersions.ts` pure TS, components); nav model in `src/features/auth/model/permissions.ts`; routes in `src/app/routes.tsx`; client in `src/shared/api/{http,mock}`. No cross-feature deep imports. ✅ |
| III. Colocated behaviour tests | `newestVersions.spec.ts`, `InventoryPage.spec.tsx`, `CacheableControl.spec.tsx`, `useDeleteVersion.spec.tsx`, `http/content.spec.ts`, `mock/createMockApi.spec.ts`, `permissions.spec.ts`, `routes` via `App.spec.tsx`, `UsersPage.spec.tsx`, `UploadCards.spec.tsx`; red first. ✅ |
| IV. Green build | `CI=true npm run verify` before each task commit. ✅ |
| V. MUI + theme | MUI `Switch` + `FormControlLabel`, shared `Badge`, `Button`, confirm dialog; colours from the theme. ✅ |
| VI. Accessibility | Switch and delete buttons named per engine/version; the confirm dialogs are the shared accessible dialog; `/inventory` stays in `app/a11y.spec.tsx` for all roles; the page spec adds an axe check with the new controls. ✅ |
| VII. Simplicity & performance | Reuse `useConfirm` for both delete steps; no new state library; list re-read after delete instead of local surgery. ✅ |
| VIII. Spec-driven | This flow; one commit per task. ✅ |
| IX. Dependencies | None added. ✅ |

## Project Structure

### Documentation (this feature)

```text
specs/023-inventory-v2/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/editor-api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code

```text
src/shared/api/
├── types.ts                    # Engine.cacheable, DeleteVersionResult
├── CmsApi.ts                   # ContentApi.setCacheable, ContentApi.deleteVersion
├── http/dto.ts                 # engine decoder: cacheable (default true)
├── http/transport.ts           # requestOrEmpty: JSON answer or null for 204
├── http/content.ts             # PATCH engines {cacheable}; DELETE content-items/:id[?force=true]
└── mock/{catalog,db,seed,revisions}.ts   # cacheable, deleteVersion, live item ids
src/features/auth/model/permissions.ts    # NAV_ITEMS without Manifests
src/app/routes.tsx                        # /manifests* → /languages
src/features/users/components/UsersPage.tsx
src/features/inventory/
├── model/newestVersions.ts     # slot key + newest id per slot
├── components/InventoryPage.tsx
├── components/ItemLine.tsx     # no channel; "goes live on next Publish"; delete slot
├── components/CacheableControl.tsx
└── components/useDeleteVersion.ts
src/features/upload/components/UploadCards.tsx
```

## Design notes

- **Delete flow** (`useDeleteVersion`): confirm → `deleteVersion(id)`; on `ApiError` with `code === 'VERSION_IS_LIVE'`
  a second `confirm` (destructive, "Delete anyway") whose description is the server message plus "After deleting it,
  publish again so app users stop using it." → `deleteVersion(id, { force: true })`. Result `deleted-live` shows the
  server message as the toast; `deleted` shows "Version deleted". Then `reload()`. A ref guards re-entry while busy.
- **Newest mark**: computed from the flat inventory (`newestVersionIds(items)`), not from the tree, so it does not
  depend on sorting.
- **HTTP delete**: without force the answer is always 204 → `transport.send`. With force it is 204 or 200 JSON →
  a new `transport.requestOrEmpty(method, path, decoder)` that returns `null` for an empty body.
- **Mock live revision**: `db.revisions.liveItemIds` (seeded with the newest version of each slot of a few items, set by
  a successful mock publish to the newest version of every slot) drives `VERSION_IS_LIVE`.
- **Hidden, not deleted**: `ChannelButton`, `useChannelActions`, `ManifestListPage`, `ManifestEditorPage` and their lazy
  exports stay; only their use is removed. CLT-221 deletes them.

## Complexity Tracking

None.
