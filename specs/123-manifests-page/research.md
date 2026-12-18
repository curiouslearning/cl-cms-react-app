# Research: Manifests page

- **R1 Routes used.** From the API's `docs/openapi.yaml` (`develop`, `820e29a`): `GET /api/game-manifests`,
  `GET /api/game-manifests/{id}?include=checks`, `POST /api/game-manifests/{id}/entries`,
  `DELETE /api/game-manifests/{id}/entries/{appKey}?expectedVersion=`, `PUT
  /api/game-manifests/{id}/entries/{appKey}/pins/{kind}`; and `GET /api/content-items` (already read by
  `content.inventory()`) for the versions of a part. Not used, though they exist: create, rename/describe, delete a
  manifest; switch on/off and retitle an entry; order (left out, spec Scope).
- **R2 Versions of a part.** The manifest gives only the pinned and newest version of each part. The versions to offer
  come from the inventory filtered by kind, engine, book (`core` and book games' `lang`) and, for `lang`, the
  manifest's language; newest first. Alternative (activity library reads per engine and tier) needs two reads per
  game; rejected.
- **R3 `pinned-version-missing`.** The entry's problems add this code (`kind`, `itemId`) to the language app list's
  codes. The manifest decoder reads it on top of the shared `problem` decoder, so the other features' `AppProblem`
  union does not change.
- **R4 Confirmation.** The shared `useConfirm` dialog, not destructive (nothing is deleted; the pin can move back).
- **R5 Mock.** `db.gameManifests` starts empty; the first read makes each language's language manifest from
  `buildLanguageApps` (removed apps left out, overrides' titles and on/off, pinned to the packs the list chose), by
  `system`, as API DEVSPEC 39.4. `include=checks` uses the requirements lists' `appCheck`. Deleting a pinned version is
  409 `VERSION_IS_PINNED` with `details.manifests`.
- **R6 Contract snapshot.** Refreshed from the API's `develop` (`820e29a`, still v0.4.0); the manifest schemas were
  already in it; `Error`, `ContentItem` (`pinnedBy`), `LanguageAppList`, `Revision` and `RevisionPreview` change.
