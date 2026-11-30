# Data model: Inventory for Manifest v2

## Engine (changed)

| Field | Type | Notes |
| --- | --- | --- |
| `cacheable` | `boolean` | New. "Can be played offline". Decoded with default `true`. |

## DeleteVersionResult (new)

```ts
type DeleteVersionResult =
  | { readonly kind: 'deleted' }                          // 204
  | { readonly kind: 'deleted-live'; readonly message: string } // 200 after force: publish again
```

## Pack slot (UI model, `features/inventory/model/newestVersions.ts`)

`slotKey(item) = [kind, engineSlug, bookSlug ?? '', langCode ?? ''].join('|')`.
`newestVersionIds(items): ReadonlySet<string>`: per slot, the item with the highest version (ties: greater id).

## Mock DB (changed)

- `engines[].cacheable: boolean` (seed: `true`, one engine `false` to show both states).
- `revisions.liveItemIds: string[]`: the items the live revision uses; a successful mock publish sets it to the newest
  version of every slot. A delete of one of them without `force` → 409 `VERSION_IS_LIVE`
  (`details.liveRevision` = the live revision's number, or 0 when the mock has none).
