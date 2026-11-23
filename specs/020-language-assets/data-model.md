# Data Model: Language assets page (React)

The page stores nothing. Its types (`src/shared/api/types.ts`) mirror the API's answer (the contract's section 3), all
fields read-only:

| Type | Fields |
|---|---|
| `LanguageAsset` | `key`, `type` (`RequirementAssetType`), `size` (number or null) |
| `LanguageAssetEstimate` | `bytes`, `unknownSizes`, `note` |
| `LanguageAssetRule` | CLT-129's `RequirementRuleResult` fields `key`, `label`, `assetType`, `needed`, `matching`, `passing`, `short`, `status`, `note`, and `failing` (`RequirementFailure` without `id`) |
| `LanguageAppCheckStatus` | `RequirementCheckStatus` or `check-failed` |
| `LanguageAppAssetCheck` | `appId`, `engine`, `book`, `title`, `status`, `message`, `rules` |
| `LanguageAssets` | `langCode`, `published`, `assets`, `estimate`, `apps` |

The HTTP decoder (`src/shared/api/http/requirements.ts`) checks every field, including the enums (asset types, statuses,
check types, severities), and refuses an unknown app status.

URL state: `?language=` (the picked language; the header's when absent).
