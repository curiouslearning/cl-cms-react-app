# Research: Manifests page, the next part

- **R1 Routes used.** From the API's `docs/openapi.yaml` (`develop`, `dcdd7c1`), on top of spec 123's five:
  `POST /api/game-manifests` (create: purposes study, pilot, other; `language` is 422 `LANGUAGE_PURPOSE`, a retired
  language 409 `LANGUAGE_RETIRED`), `PATCH /api/game-manifests/{id}` (name, description), `DELETE
  /api/game-manifests/{id}?expectedVersion=` (204; a language manifest 409 `LANGUAGE_MANIFEST`), `PATCH
  /api/game-manifests/{id}/entries/{appKey}` (`enabled`, `title`), `PUT /api/game-manifests/{id}/order` (`appKeys`,
  every game once); and `GET /api/languages/{code}/assets` (already read by `requirements.languageAssets`).
- **R2 Layout.** A nested route keeps the list mounted while the child changes, so choosing a manifest reads only that
  manifest. `ListDetailLayout` puts the detail in a narrow aside on the right; the design wants the list narrow and
  the manifest wide, so the feature lays out its own grid (1fr / 3fr), with the same desktop-first max-width rule.
  Alternative: one component reading `:id` with the list inside (no outlet): rejected, it remounts nothing less and
  complicates the narrow-screen rule.
- **R3 What the asset set can give.** `LanguageAssets.assets` (key, type, size) per language and `apps[]` (one per
  visible app of the language's app list, `appId` = `<appKey>::<code>`) with rules (`assetType`, `needed`, `matching`,
  `short`, `failing`). Counts by type come from `assets`; what is missing from the rules of the apps whose `appId`
  matches a game of the manifest. Not given: a per-manifest set (a study manifest's games may differ from the app
  list), UI audio and UI text, and a download size for a new device (`estimate.bytes` is library assets of the
  language only and the parent app contract says devices do not download library items in this version). Left out,
  listed as needing an API change.
- **R4 Reorder control.** Buttons, not drag and drop: keyboard and screen reader work with no library (the Apps tab
  uses the same pattern).
- **R5 Mock.** The mock adds the five writes with the API's refusals; its `languageAssets` stays empty (spec 123's
  PIN), so page tests stage the answer.
