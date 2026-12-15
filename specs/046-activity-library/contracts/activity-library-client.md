# Contract: `CmsApi.activityLibrary`

The API side is merged (cl-cms-express-api `docs/openapi.yaml`, tag `activity-library`; its spec 041). Every
signed-in role may call it; it changes nothing.

```ts
export interface ActivityLibraryApi {
  /** GET /api/activity-library: every engine, by title, with its books and languages. */
  tree(): Promise<ActivityLibrary>
  /** GET /api/activity-library/{engine}: 404 for an unknown engine. */
  engine(engineSlug: string): Promise<ActivityEngineDetail>
  /**
   * GET /api/activity-library/{engine}/languages/{code}[?book=<slug>]: 404 for a tier with no version or an unknown
   * engine; `book` null for a game's language.
   */
  language(engineSlug: string, langCode: string, bookSlug: string | null): Promise<ActivityLangDetail>
}
```

| Member | Request | Answer decoded as |
|---|---|---|
| `tree()` | `GET /api/activity-library` | `ActivityLibrary` |
| `engine('wg')` | `GET /api/activity-library/wg` | `ActivityEngineDetail` |
| `language('wg', 'sw', null)` | `GET /api/activity-library/wg/languages/sw` | `ActivityLangDetail` |
| `language('wg', 'sw', 'fox')` | `GET /api/activity-library/wg/languages/sw?book=fox` | `ActivityLangDetail` |

Path segments are URI-encoded. A malformed answer rejects with the decoder's error; an unknown app problem code is
kept as `{ code: 'other', unknownCode }`. Errors follow the shared transport (`ApiError`, `SessionExpiredError`,
`NetworkError`).
