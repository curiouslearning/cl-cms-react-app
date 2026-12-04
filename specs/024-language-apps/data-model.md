# Data model: Language page with an Apps tab

Client-side types (in `src/shared/api/types.ts`), mirroring the contract
([contracts/language-apps-api.md](contracts/language-apps-api.md)).

| Type | Fields | Notes |
| --- | --- | --- |
| `AppState` | `'on' \| 'off' \| 'removed'` | |
| `ChosenPack` | `kind` (`engine`, `core`, `lang`), `id`, `version`, `size` (number or null) | `size` null: no public files yet |
| `AppIcon` | `path`, `size`, `sha256` | |
| `AppProblem` | `missing-runtime` (`missing`: `engine-pack`/`engine-record`), `invalid-engine-settings` (`field`, `reason`), `missing-book-pack` (`bookSlug`), `missing-icon` (`pack`), `pack-not-ready` (`pack`), or any other `{ code }` | open union |
| `LanguageApp` | `appKey`, `appId`, `engineSlug`, `bookSlug`, `state`, `title`, `defaultTitle`, `isDefaultTitle`, `order`, `packs`, `icon`, `problems`, `visible` | `engine` settings are not read by this page |
| `LanguageAppList` | `langCode`, `apps`, `visibleCount` | apps in list order |

Derived in `model/` (pure):

- **Listed apps**: `state !== 'removed'`, in the API's order; **removed apps**: `state === 'removed'`.
- **State label**: `off` → "Off"; `on` and visible → "Visible"; `on` with problems → "Not published".
- **Has override**: `state !== 'on' || !isDefaultTitle || order !== null` (Reset is offered).
- **Pack text**: "Engine v3 · Book v2 · Language v5" from `packs` (kind order engine, core, lang).

Mock store (`src/shared/api/mock/db.ts`): `languageAppOverrides: { langCode, appKey, state, title, sortOrder }[]`.
