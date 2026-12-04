# Research: Inventory for Manifest v2

## R1 Which version is "newest"

- **Decision**: the API's `pickLiveVersion` rule: highest `version` in the slot, ties to the greater item id (spec 029,
  T004 there). Slot = (`kind`, `engineSlug`, `bookSlug`, `langCode`).
- **Why**: the mark promises what the next Publish does; using the same rule keeps that promise.
- **Alternatives**: the newest `createdAt` (rejected: not what Publish uses); reading the live revision's items
  (rejected: `GET /api/revisions/live` does not list items).

## R2 How the HTTP client reads a delete that may or may not have a body

- **Decision**: `send` without force (always 204 or an error); a new `Transport.requestOrEmpty` with force (204 → `null`,
  200 → decoded `{ message }`).
- **Alternatives**: always `request` (rejected: fails on 204); reading `Response` in `content.ts` (rejected: bypasses
  the transport's error mapping).

## R3 The second delete step

- **Decision**: the shared confirm dialog, called a second time with the server's message, "Delete anyway" as the
  destructive action.
- **Why**: same dialog the app uses everywhere (focus, axe-checked, lazy); no new component.

## R4 Hiding Manifests

- **Decision**: remove the nav item from `NAV_ITEMS` and replace the `/manifests` route children with `<Navigate
  to="/languages" replace />`. The lazy page exports stay for CLT-221.
- **Note**: the chunk-graph check (`npm run size`) only requires lazy chunks to stay lazy; an unreachable lazy chunk is
  still built because `lazyPages.ts` keeps the `import()`.

## R5 `cacheable` when absent

- **Decision**: `withDefault(boolean, true)`. An older API keeps working; the contract says `true` is the default.
