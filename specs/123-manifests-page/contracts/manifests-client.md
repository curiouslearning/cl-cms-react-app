# Client contract: `CmsApi.gameManifests`

| Method | Request | Answer |
|---|---|---|
| `list()` | `GET /api/game-manifests` | `GameManifestSummary[]` (the answer's `items`) |
| `get(id)` | `GET /api/game-manifests/{id}?include=checks` | `GameManifest` |
| `addEntry(id, appKey, expectedVersion)` | `POST /api/game-manifests/{id}/entries` `{ appKey, expectedVersion }` | `GameManifest` (201) |
| `removeEntry(id, appKey, expectedVersion)` | `DELETE /api/game-manifests/{id}/entries/{appKey}?expectedVersion=` | `GameManifest` (200) |
| `pin(id, appKey, kind, itemId, expectedVersion)` | `PUT /api/game-manifests/{id}/entries/{appKey}/pins/{kind}` `{ itemId, expectedVersion }` | `GameManifest` |

Refusals reject with `ApiError` carrying `code` (`MANIFEST_CHANGED`, `ENTRY_EXISTS`, `MANIFEST_FULL`,
`NO_*_PACK`, `PACK_NOT_READY`, `UNKNOWN_VERSION`, `PIN_WRONG_SLOT`) and `details`.
