# Data model: Activity library page

Client types in `src/shared/api/types.ts`, read-only, mirroring the API's `docs/openapi.yaml` schemas.

| Type | Fields | API schema |
|---|---|---|
| `ActivityKind` | `'game' \| 'book-player'` | `ActivityKind` |
| `TierVersion` | `id`, `version`, `versionNotes`, `size`, `packBytes \| null`, `fileCount \| null`, `hasIcon`, `uploadedBy \| null`, `createdAt` | `TierVersion` |
| `TierSummary` | `count`, `newest: TierVersion \| null` | `TierSummary` |
| `ActivityLanguage` | `langCode`, `languageDisplayName \| null`, `lang: TierSummary` | `ActivityLanguage` |
| `ActivityBook` | `slug`, `title`, `initialized`, `core: TierSummary`, `languages` | `ActivityBook` |
| `ActivityEngine` | `slug`, `title`, `kind`, `initialized`, `engine: TierSummary`, `books`, `languages` | `ActivityEngine` |
| `ActivityLibrary` | `engines` | `ActivityLibrary` |
| `RequirementsSummary` | `source: RequirementListSource`, `revision \| null`, `ruleCount` | `RequirementsSummary` |
| `EngineSettings` | `orientation`, `userType` (string), `cacheable`, `urlTemplate` | `ActivityEngineDetail.settings` |
| `ActivityBookDetail` | `ActivityBook` + `versions`, `requirements \| null` | `ActivityEngineDetail.books[]` |
| `ActivityEngineDetail` | engine fields + `settings \| null`, `versions`, `requirements \| null`, `books: ActivityBookDetail[]` | `ActivityEngineDetail` |
| `ActivityLangApp` | `appKey`, `state: AppState`, `title`, `visible`, `problems: AppProblem[]`, `packs: ChosenPack[]` | `ActivityLangDetail.app` |
| `ActivityLangDetail` | `engine {slug,title,kind}`, `book {slug,title} \| null`, `language {code, displayName \| null}`, `versions`, `app \| null`, `library: LanguageAppAssetCheck \| null` | `ActivityLangDetail` |

## The pick (page state, in the address)

| Pick | Address | Detail read |
|---|---|---|
| none | `/activity-library` | none |
| engine | `?engine=<slug>` | `engine(slug)` |
| book | `?engine=<slug>&book=<slug>` | `engine(slug)`, then the book in `books` |
| language of a game | `?engine=<slug>&language=<code>` | `language(slug, code, null)` |
| language of a book | `?engine=<slug>&book=<slug>&language=<code>` | `language(slug, code, book)` |

`language` without `engine` is ignored (no pick).
