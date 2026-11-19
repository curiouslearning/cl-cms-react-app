# Data Model: Language pack upload requires the app icon

## LanguagePackUpload (`src/shared/api/types.ts`)

This is the type AC4 refers to (the ticket names `uploads.ts`, which only consumes it).

| Field | Type before | Type after | Notes |
| ----- | ----------- | ---------- | ----- |
| `engineSlug` | `string` | unchanged | an initialized engine |
| `langCode` | `string` | unchanged | a non-retired language |
| `bookSlug` | `string \| null` | unchanged | only for core-level engines |
| `versionNotes` | `string` | unchanged | may be empty |
| `file` | `File` | unchanged | the ZIP |
| `icon` | `File \| null` | **`File`** | the app icon PNG; sent as the `icon` form field |

## Validation

In the form, in order (first problem wins):

1. ZIP present, else "Choose a ZIP" (unchanged).
2. Language picked, else "Pick a language (add new ones in the Languages tab)" (unchanged).
3. Icon present, else "Choose an app icon (PNG). Every new version needs one." (accepted 2026-11-19).
4. Icon `size <= MAX_ICON_BYTES` (2 × 1024 × 1024), else "The app icon must be 2 MB or smaller." (accepted 2026-11-19).

On the server (unchanged): a non-PNG icon → 400 `BAD_REQUEST` "The icon is not a PNG image"; an icon over 2 MiB →
413 `PAYLOAD_TOO_LARGE` `"icon" is larger than 2097152 bytes`; no icon → 400 `BAD_REQUEST` "A language pack needs its
icon. Attach a PNG as the "icon" field."

No other entity changes. `InventoryItem.hasIcon` stays `boolean`: items stored before this rule may have no icon.
