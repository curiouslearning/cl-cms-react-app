# Data model: Link a schema app to its engine

## App and AppSummary (client types, `src/shared/api/types.ts`)

| Field | Type | Notes |
|---|---|---|
| `engineSlug` | `string \| null` | The engine whose gameplay data schema the app holds; `null` when not linked or when the API sends no field |

## AppPatch

| Field | Type | Notes |
|---|---|---|
| `engineSlug?` | `string \| null` | Sent only when set; `null` unlinks |

## Mock `AppRecord` (`src/shared/api/mock/db.ts`)

| Field | Type | Notes |
|---|---|---|
| `engineSlug?` | `string \| null` | Optional so the seeds stay unchanged (unlinked, as the API's fixtures) |

Rules (as the API): an engine slug must be in `db.engines`; at most one app per engine; re-linking the same engine is a
no-op; deleting an app frees its engine (the record goes).

## Engine link refusal (`src/shared/api/schemaErrors.ts`)

`engineLinkedOf(error)` → `{ engineSlug: string; appId: string | null; appName: string | null } | null`, from a 409
`ENGINE_ALREADY_LINKED`.

## Save decision (`src/features/apps/model/engineLink.ts`)

```text
LinkChange =
  | { kind: 'none' }                          // the pick equals the current link
  | { kind: 'link';   to: string }            // no link before: no confirmation
  | { kind: 'move';   from: string; to: string }   // confirmation
  | { kind: 'unlink'; from: string }          // confirmation
```

`engineOptions(engines, apps, appId)` → one option per engine: `{ slug, label: '<title> (<slug>)', heldBy: string | null }`
where `heldBy` is the other app's name (the option is disabled when set).
