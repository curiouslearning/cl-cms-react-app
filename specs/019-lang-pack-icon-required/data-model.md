# Data Model: Language pack upload requires the app icon

## LanguagePackUpload (`src/shared/api/types.ts`)

| Field | Type before | Type after | Notes |
| ----- | ----------- | ---------- | ----- |
| `engineSlug` | `string` | unchanged | an initialized engine |
| `langCode` | `string` | unchanged | a non-retired language |
| `bookSlug` | `string \| null` | unchanged | only for core-level engines |
| `versionNotes` | `string` | unchanged | may be empty |
| `file` | `File` | unchanged | the ZIP |
| `icon` | `File \| null` | **`File`** | the app icon PNG; sent as the `icon` form field |

Validation in the form (in order): ZIP present → language picked → icon present. PNG content and size are checked by
the API (400 "The icon is not a PNG image"; 2 MiB part limit).

No other entity changes. `InventoryItem.hasIcon` stays `boolean`: items stored before this rule may have no icon.
