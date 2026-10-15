# Implementation Plan: HTTP Client for the CMS API

**Branch**: `003-http-client` (stacked on `002-resilience`) | **Date**: 2026-10-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/003-http-client/spec.md`

## Summary

Replace the placeholder `createHttpApi` with a real client for `cl-cms-express-api` contract v0.3.0 (first planned
against v0.2.0; the update added uploads, icons, previews, rate limits and request ids). It is built in three
layers under `src/shared/api/http/`:

1. **`decode.ts`**: a few typed decoders (`string`, `number`, `boolean`, `nullable`, `array`, `object`, `oneOf`) that
   narrow `unknown` JSON without casts (Constitution I). A mismatch throws a `DecodeError` naming the field path.
2. **`transport.ts`**: `createTransport({ baseUrl, fetch })` sends JSON with `credentials: 'include'` and maps
   failures: a rejected `fetch` → `NetworkError` (with `cause`), 401 → `SessionExpiredError` (except where the caller
   allows it), other non-2xx → `ApiError(envelope message, status)`, a 2xx that isn't JSON or fails its decoder →
   `ApiError('The CMS server sent an unexpected answer…', status)`, 204 → `undefined`.
3. **One file per namespace** (`session.ts`, `languages.ts`, `content.ts`, `slugs.ts`, `manifests.ts`, `publish.ts`,
   `tokens.ts`, `users.ts`): the contract's paths and bodies, plus decoders that map contract DTOs onto the existing
   `CmsApi` types (`dto.ts`). `createHttpApi.ts` composes them. Uploads (`uploads.ts`) send multipart with an
   idempotency key kept per `File` until a definite answer; `content.iconUrl` and `content.previewInfo` use the icon
   and preview endpoints. The transport also sends `FormData` and extra headers, and reads `Retry-After` and
   `X-Request-Id`.

Configuration gets a typed `ImportMetaEnv` (`src/vite-env.d.ts`), a dev and preview proxy in `vite.config.ts`
(`/api`, `/health` → `CMS_API_PROXY_TARGET`, default `http://localhost:3000`), an annotated `.env.example` and
`env.README.md`.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), React 19.2

**Primary Dependencies**: unchanged. The platform `fetch`, `URL`, `URLSearchParams` and `JSON` cover the HTTP needs;
the decoders are a few dozen lines, so no validation library (zod, valibot) is added.

**Storage**: none in the browser. The client keeps two values in memory: the sign-in provider from the last session
check and each manifest's public URL from the last manifest answer.

**Testing**: Jest + jsdom. Contract tests inject a fake `fetch` (a function taking `RequestInfo`/`RequestInit`) that
records each request and answers from a table; no network.

**Target Platform**: evergreen browsers; Vite dev server proxy in development.

**Project Type**: single-page web application (frontend only)

**Performance Goals**: the HTTP client is in the entry chunk (the data seam is created at start-up); budget 150 kB
gzip.

**Constraints**: no page changes (FR-011); `VITE_*` values are public.

**Scale/Scope**: 44 operations, about 13 source files.

### New dependencies (Constitution IX)

None. Considered and rejected: a schema library (zod ~13 kB gzip, valibot ~2 kB) for response validation. The DTOs
are flat and few; hand-written decoders cost less than a dependency and keep the error messages in our words.

## Constitution Check

| Principle | Status | How this plan complies |
| --------- | ------ | ---------------------- |
| I. Strict type safety | ✅ | All response JSON is `unknown` until a decoder narrows it. No `any`, no unchecked `as`. Unions (`Role`, `Channel`, …) are decoded with `oneOf` against the existing constant lists. |
| II. Feature-driven architecture | ✅ | Everything is in `src/shared/api/http/` (the seam's implementation); features and pages are untouched. |
| III. Colocated spec tests | ✅ | Each `http/*.ts` has its `*.spec.ts`; every method has a contract test (request + answer + error). |
| IV. Green build | ✅ | `npm run verify` before every commit. |
| V. Component-driven UI | ✅ | No UI change. |
| VI. Accessibility first | ✅ | No UI change; existing error and loading states are reused. |
| VII. Simplicity & performance | ✅ | No new library; the entry chunk budget is re-checked at the polish step. |
| VIII. Spec-driven | ✅ | Full flow without a review stop; blocked work is recorded as open tasks. |
| IX. Dependency discipline | ✅ | None added. |

## Project Structure

### Documentation (this feature)

```text
specs/003-http-client/
├── plan.md  research.md  quickstart.md  tasks.md  test-plan.md
├── contracts/http-mapping.md   # CmsApi → contract mapping as implemented, plus the mismatches found
└── checklists/requirements.md
```

### Source Code

```text
.env.example                      # new: every VITE_* and dev-server variable, annotated
env.README.md                     # new: where each value comes from (mock, local HTTP, production)
vite.config.ts                    # + dev/preview proxy
src/vite-env.d.ts                 # new: typed ImportMetaEnv
src/test/fakeFetch.ts             # new: recording fake fetch for the contract specs (test-only)
src/shared/api/
├── createApi.ts                  # ApiEnv from ImportMetaEnv; passes fetch to the HTTP client
└── http/
    ├── decode.ts (+spec)         # decoders
    ├── transport.ts (+spec)      # fetch, credentials, error mapping
    ├── dto.ts (+spec)            # contract DTO → CmsApi type decoders
    ├── session.ts languages.ts content.ts slugs.ts manifests.ts publish.ts tokens.ts users.ts (+spec each)
    ├── uploads.ts (+spec)        # multipart uploads with Idempotency-Key
    └── createHttpApi.ts (+spec)  # composition and the full member table
```

**Structure Decision**: unchanged single project; the change is confined to the data seam's HTTP implementation and
build configuration.

## Complexity Tracking

No violations.
