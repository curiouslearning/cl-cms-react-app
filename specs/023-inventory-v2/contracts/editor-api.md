# Contract: engine `cacheable` and deleting one version

Copied from `cl-cms-express-api` `docs/openapi.yaml` and `src/features/content-items/content-items.{routes,service}.ts`
on its `main` (`5f5c811`, CLT-206 PR #20 and CLT-213 PR #25). The API owns this contract; this copy is what the CMS
app calls.

## `GET /api/engines` (any signed-in role)

Answers `Engine[]`. `Engine` now has `cacheable: boolean` (required in the schema; default `true` for every engine,
"whether devices may cache this engine's packs"). Other fields unchanged: `slug`, `title`, `urlTemplate`,
`hasCoreLevel`, `orientation`.

## `PATCH /api/engines/{slug}` (admin, user; contributors 403)

Body: `{ orientation?, cacheable? }`, `additionalProperties: false`, at least one property. The CMS app sends only the
field it changes: `{ "cacheable": false }`.

| Answer | Meaning |
| --- | --- |
| 200 `Engine` | The updated engine (the CMS reads `cacheable` from it). Schedules a rebuild. |
| 400 / 401 / 403 / 404 | Usual error envelope `{ error: { code, message, details? } }`. |

## `DELETE /api/content-items/{id}[?force=true]` (admin, user; contributors 403)

Deletes one pack version: its row, its private ZIP and icon, and its public pack files and icon (public files are
kept while one of the last 10 revisions uses the version).

| Answer | Meaning |
| --- | --- |
| 204 | Deleted. |
| 200 `{ item: ContentItem, publicFilesKept: true, message }` | Only with `force=true`, when the live revision uses the version. `message`: "Version N was deleted, but the live revision still uses it. Publish again so app users stop using it; its public files are kept until no recent revision uses them." |
| 409 `VERSION_IS_LIVE` | Without `force`, the live revision uses it. `details.liveRevision`: the revision number. `message`: "Version N is used by the live revision R. Publish without it first, or delete it with force=true and publish again." |
| 400 / 401 / 403 / 404 | Usual error envelope. |

`force` accepts `true | false | 1 | 0`; the CMS app sends `force=true` only.

## Newest version (`pickLiveVersion`, API spec 029)

The next Publish uses, for each slot, the highest `version`; on equal versions the greater item id. Status is ignored.
