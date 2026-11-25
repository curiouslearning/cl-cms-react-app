# Quickstart: Basic Publish page

## Automated

```bash
npm ci
npx jest src/features/publish src/shared/api/http/revisions src/shared/api/mock/revisions src/shared/api/revisionErrors
npm run verify
```

Expected: every scenario of spec.md US1 to US3 passes (names follow the scenarios), axe has no violations, verify is
green (initial JS ≤ 150 kB gzip).

## Manual, against the mock (`npm run dev`, mock API)

1. Sign in as Admin and open Publish: "Live revision" shows the seed's revision, its time and publisher; no delivery
   banner, no CMS/PUBLIC text.
2. Press Publish → confirm → "Published revision N: X languages, Y apps"; the live card shows N.
3. In the console: `cmsMock.failNextRevision({ status: 503, code: 'PUBLISH_WRITE_FAILED', message: '…', details:
   { revision: 9, written: ['static/v2/languages/en.json'], liveChanged: true } })`, publish again → "1 language was
   already updated for app users", no "did not change".
4. Repeat with `{ status: 422, code: 'MISSING_FILES', … }` → the missing files with their apps, and "The live content
   did not change."
5. Sign in as Contributor: the page shows the live revision, no Publish button.

## Manual, against the API (test environment)

Sign in with Google as an editor, open Publish, publish once; confirm the live revision changes and the request is
`POST /api/revisions` with no body. The CDN warning will not appear until CLT-216.
