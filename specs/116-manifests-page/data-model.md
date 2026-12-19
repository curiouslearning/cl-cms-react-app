# Data model: Manifests page, the next part

Spec 123's types are unchanged. New:

- **`GameManifestInput`**: `purpose` (`study` | `pilot` | `other` as the page offers; the type allows any purpose so
  the API's refusal can be tested), `langCode`, `name`, `description?`.
- **`GameManifestChange`**: `name?`, `description?`.
- **`GameManifestEntryChange`**: `enabled?`, `title?` (`string | null`; null or empty is the default title).
- **Manifest list groups** (`model/manifestList.ts`): `{ label: 'Language manifests' | 'Other manifests', items }`,
  language manifests first, each in the API's order; an empty group is left out.
- **Delivered assets** (`model/deliveredAssets.ts`): `counts`: `{ type, label, count }[]` from the asset set by type
  (types with none left out); `missing`: `{ game, rule, short, matching, needed, type }[]` for short rules of the
  manifest's games the answer checks; `unchecked`: the number of the manifest's games the answer does not check.
