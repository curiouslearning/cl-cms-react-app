# Implementation Plan: Language pack upload requires the app icon

**Branch**: `feature/019-lang-pack-icon-required` | **Date**: 2026-11-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/019-lang-pack-icon-required/spec.md`
([CLT-238](https://curiouslearning.atlassian.net/browse/CLT-238))

## Summary

The API (CLT-206) now refuses a language pack upload without an icon. The CMS catches it first: the language pack
card drops "(optional)" from the icon label and, like its "Choose a ZIP" check, refuses to submit without an icon
("Choose an app icon PNG") and sends nothing. The shared upload type `LanguagePackUpload.icon` becomes `File` (was
`File | null`), so the compiler stops any caller from sending a language pack without one. A server refusal is still
shown through the card's existing `toast.show(errorMessage(e), 'error')`. No new component, pattern, dependency or API
change.

## Verified API contract

Checked in `cl-cms-express-api` on `origin/main` at `0e3f984` (the CLT-206 merge, PR #20):

| What | Value | Source |
| ---- | ----- | ------ |
| Endpoint | `POST /api/content-items`, multipart | `src/features/content-items/content-items.routes.ts` |
| Icon field name | `icon` (file part; limit 2 MiB, `DEFAULT_UPLOAD_LIMITS.icon`) | `content-items.routes.ts` lines 21–27, 55 |
| Rule | `kind=lang` with no `icon` part → refused; engine/core with an `icon` → refused ("Only language packs have an icon"); a non-PNG icon → refused ("The icon is not a PNG image") | `content-items.uploads.ts` `checkFiles`, lines 175–187 |
| Status | `400` (`BadRequestError`) | `src/shared/http/errors.ts` line 21–23 |
| Code | `BAD_REQUEST` | same; asserted in `content-items.uploads.api.feature` line 40 |
| Message | `A language pack needs its icon. Attach a PNG as the "icon" field.` | `content-items.uploads.ts` line 184; `content-items.uploads.service.feature` line 66 |
| Body | `{ "error": { "code": "BAD_REQUEST", "message": "<message>" } }` (no `details`) | `src/shared/http/error-handler.ts` `envelope`, lines 21–24 and 105 |
| Header | `X-Request-Id` echoed on every answer | `src/shared/http/logging.ts` lines 181–189 |
| Order | `checkFiles` runs first in `store` (line 303), before the engine/language/core checks, so a missing icon is reported before a missing core | `content-items.uploads.ts` lines 303–310 |
| Side effects | a refused upload stores nothing and creates no version | `content-items.uploads.api.feature` scenario at line 29 |
| Timing | the refusal comes only after the whole multipart body (the ZIP) has been streamed | express-api `specs/029-language-apps/plan.md`, Hand-offs (stated there; not re-checked in the multipart code) |

How this app shows it (checked in this repo): `src/shared/api/http/transport.ts` turns the envelope into
`ApiError(message, 400)` and appends ` (request <id>)` when `X-Request-Id` is present (`withRequestId`, line 114).
The 400 is a definite refusal, so `uploads.ts` (`outcomeUncertain`) drops that upload's idempotency key. The card shows
`errorMessage(e)` in an error toast. So the editor sees:
`A language pack needs its icon. Attach a PNG as the "icon" field. (request <id>)`.

**Unverified**: not run against a live API (verified by reading the merged code and its Gherkin scenarios only); the
"refused only after the ZIP is streamed" timing is taken from the express-api plan's hand-off note.

## Technical Context

**Language/Version**: TypeScript (strict), React 19

**Primary Dependencies**: MUI, React Router v7 (existing; nothing added)

**Storage**: N/A

**Testing**: Jest + React Testing Library + `user-event`; `fakeFetch` for HTTP-level tests

**Target Platform**: browser (CMS web app)

**Project Type**: web application (front end only)

**Performance Goals**: N/A (no new code on the start-up path; the Upload page is already lazy)

**Constraints**: `npm run verify` green at every commit; no API change

**Scale/Scope**: 1 component, 1 type, 1 HTTP client, the mock API, 5 spec files, 3 older spec docs

## Reused patterns (no new pattern)

- **Required file**: every upload card checks its files at the top of `submit` and returns
  `toast.show('<message>', 'error')` before calling the API (`EngineUploadCard`, `CoreUploadCard` and
  `LanguagePackCard`: `if (!zip) return toast.show('Choose a ZIP', 'error')`; `LanguagePackCard` also checks the
  language). The icon check is one more line of the same kind, after the language check.
- **Required-field labels**: required fields have plain labels ("ZIP file", "Language", "Core title"); optional ones say
  "(optional)" ("Version notes (optional)"). The icon becomes "App icon PNG". No `required` attribute, no asterisk: no
  card uses them.
- **API errors**: every card does `catch (e) { toast.show(errorMessage(e), 'error') }`. AC5 needs no code, only a test.
- **Tests**: card tests drive the real page with the mock API (`renderRoute(<UploadPage />)`); a failing API is
  injected by replacing one `api.uploads` member, as the T040 test does with `uploadEngine`.

## Callers and dependents of an optional icon

| Place | Today | Change |
| ----- | ----- | ------ |
| `src/shared/api/types.ts` `LanguagePackUpload.icon` | `File \| null` | `File` |
| `src/shared/api/http/uploads.ts` `uploadLanguagePack` | passes `u.icon` to the generic `upload(…, icon: File \| null = null)` | none needed (the generic helper keeps `File \| null` for engine/core); the doc comment is updated |
| `src/shared/api/mock/catalog.ts` `uploadLanguagePack` | `hasIcon = upload.icon !== null` | `hasIcon` is always `true` |
| `src/features/upload/components/UploadCards.tsx` `LanguagePackCard` | sends `icon.get()` (may be `null`), label "(optional)", doc comment "optional" | check, label, comment |
| `UploadCards.spec.tsx` | label "App icon PNG (optional)"; "requires a core for core-level engines" uploads without an icon | new label; that test adds an icon; new tests for AC1, AC2, AC5 |
| `src/app/App.spec.tsx` "uploads a language pack with its icon to the server" | label "App icon PNG (optional)" | new label only |
| `src/shared/api/http/uploads.spec.ts` | "…and no icon when there is none"; 409 case with `icon: null`; T032 helper default `icon: null`; T039 "gives a removed icon and a replaced icon each their own key" | send an icon everywhere; rename the "no icon" case; T039 case becomes "gives a replaced icon its own key, and the first icon its first key" |
| `src/shared/api/http/createHttpApi.spec.ts` | `icon: null` | an icon `File` |
| `src/shared/api/mock/createMockApi.spec.ts` | `base = { …, icon: null }` | an icon `File` |
| Inventory icon display (`hasIcon`, `iconUrl`, play glyph) | reads stored items | none: old items may still lack an icon |
| `specs/001-cms-frontend/spec.md` US5 intro ("with an optional icon"); scenarios 5–7 | historical | a one-line note pointing to spec 019 (scenario 7's "valid upload" now includes an icon) |
| `specs/003-http-client/research.md` R10 ("`icon` when present"), `contracts/http-mapping.md` row `icon?` | historical | a one-line note each, pointing to spec 019 |

`specs/003-http-client/test-plan.md` names the old test "…no icon when there is none". It is a dated record of that
feature's run, so it is left as it is (the new test plan records the renamed test).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check |
| --------- | ----- |
| I. Strict types | Pass. The type gets stricter (`File`); after `if (!png) return …` the value narrows to `File` without a cast. |
| II. Feature-driven | Pass. Changes stay in `src/features/upload/` and `src/shared/api/`; no new cross-feature import. |
| III. Colocated behavior tests | Pass. Every AC maps to an `it(...)` in the colocated spec files (see tasks); tests first. |
| IV. Green build | Pass. `npm run verify` before every commit; the type change and its test updates land in one commit so typecheck stays green. |
| V. Component-driven UI | Pass. Existing `Field`/`Input`/toast; no new styling. |
| VI. Accessibility | Pass. Label text change only; the field keeps its `<label for>`; the error is the existing toast. |
| VII. Simplicity & performance | Pass. One guard line; nothing on the start-up path. |
| VIII. Spec-driven | Pass. This spec, plan and tasks; one commit per task. |
| IX. Dependencies | Pass. None added. |

Post-design re-check: unchanged, all pass. No Complexity Tracking needed.

## Project Structure

### Documentation (this feature)

```text
specs/019-lang-pack-icon-required/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/upload-language-pack.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── features/upload/components/
│   ├── UploadCards.tsx          # LanguagePackCard: label, guard, doc comment
│   └── UploadCards.spec.tsx     # AC1, AC2, AC3, AC5
├── shared/api/
│   ├── types.ts                 # LanguagePackUpload.icon: File
│   ├── http/uploads.ts          # doc comment only
│   ├── http/uploads.spec.ts     # AC4 cases
│   ├── http/createHttpApi.spec.ts
│   ├── mock/catalog.ts          # hasIcon always true
│   └── mock/createMockApi.spec.ts
└── app/App.spec.tsx             # label in the HTTP-level upload test
```

**Structure Decision**: existing feature `src/features/upload/` and the shared API layer `src/shared/api/`.

## Delivery order

1. **US1 first** (card label, guard and tests). The guard narrows the icon to `File` in the card, which the current
   `File | null` type accepts, so this commit compiles on its own.
2. **US2 next** (type `File`, mock, client comment, and every spec that passed `icon: null`). The type change breaks
   compilation of each caller that passes `null`, so all of them move in this one commit. Because the card already
   passes a `File` after step 1, the card does not change here.
3. Older spec notes, then CHANGELOG and test plan.

Reverting US2 alone leaves a working card (the old type still accepts a `File`); reverting US1 alone fails typecheck
once US2 is in, so revert US2 before US1, as with any dependent pair of task commits.

## Cross-project needs

None. The API contract above is already merged; this feature only consumes it.
