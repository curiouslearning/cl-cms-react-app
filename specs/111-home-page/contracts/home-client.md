# Client contract: `CmsApi.home`

```ts
export interface HomeApi {
  /** `GET /api/home/summary`: what needs attention, in one read. Every signed-in role; read only. */
  summary(): Promise<HomeSummary>
}
```

- HTTP: `GET /api/home/summary` with credentials, no query, no body. 200 → decoded `HomeSummary` (data-model.md);
  401 → `SessionExpiredError`; any other error → `ApiError` as the transport maps it. The endpoint has no error of its
  own (500 for an unexpected one).
- Decoding: every field is checked; an app problem with an unknown `code` is kept as `{ code: 'other', unknownCode }`.
- Mock: the same shape from the mock's data (API DEVSPEC section 38's rules); `signed-in` access.
- Source: API `docs/openapi.yaml` operation `getHomeSummary` and schema `HomeSummary` on `develop`.
