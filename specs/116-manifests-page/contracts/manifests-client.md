# Client contract: `CmsApi.gameManifests`, the added methods

| Method | Request | Answer |
|---|---|---|
| `create(input)` | `POST /api/game-manifests` `{ purpose, langCode, name, description? }` | `GameManifest` (201) |
| `update(id, change, expectedVersion)` | `PATCH /api/game-manifests/{id}` `{ name?, description?, expectedVersion }` | `GameManifest` |
| `remove(id, expectedVersion)` | `DELETE /api/game-manifests/{id}?expectedVersion=` | nothing (204) |
| `changeEntry(id, appKey, change, expectedVersion)` | `PATCH /api/game-manifests/{id}/entries/{appKey}` `{ enabled?, title?, expectedVersion }` | `GameManifest` |
| `order(id, appKeys, expectedVersion)` | `PUT /api/game-manifests/{id}/order` `{ appKeys, expectedVersion }` | `GameManifest` |

Refusals reject with `ApiError` carrying `code` (`LANGUAGE_PURPOSE`, `LANGUAGE_RETIRED`, `LANGUAGE_MANIFEST`,
`MANIFEST_CHANGED`, `BAD_REQUEST`) and `details`. The asset card reads `requirements.languageAssets(code)` (spec 046,
unchanged).
