# Implementation Plan: Language pack upload requires the app icon

**Branch**: `feature/019-lang-pack-icon-required` | **Date**: 2026-11-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/019-lang-pack-icon-required/spec.md`
([CLT-238](https://curiouslearning.atlassian.net/browse/CLT-238)). Review fixes (tech lead, architect, PM/analyst)
applied 2026-11-19.

## Summary

The API (CLT-206) now refuses a language pack upload without an icon. The CMS catches it first. The language pack
card is retitled "Upload language pack (ZIP + app icon)", labels the field "App icon (PNG)" and adds a hint under it
("Needed for every new version. Without it, the app is hidden from learners."). Like its "Choose a ZIP" check, it
refuses to submit without an icon ("Choose an app icon (PNG). Every new version needs one.") or with an icon over the
server's 2 MB limit ("The app icon must be 2 MB or smaller."), and sends nothing. The shared upload type
`LanguagePackUpload.icon` becomes `File` (was `File | null`), so the compiler stops any caller from sending a language
pack without one. A server refusal is still shown through the card's existing `toast.show(errorMessage(e), 'error')`.
No new component, pattern, dependency or API change.

**Where AC4 lands**: the ticket says the API client type in `src/shared/api/http/uploads.ts`. That type actually lives
in `src/shared/api/types.ts` (`LanguagePackUpload`, used by `CmsApi.uploads.uploadLanguagePack`, the HTTP client and
the mock). The change is made there. `uploads.ts` gets only a doc comment; its generic `upload()` helper keeps
`icon: File | null` because engine and core uploads have no icon.

## Verified API contract

Checked in `cl-cms-express-api` on `origin/main` at `0e3f984` (the CLT-206 merge, PR #20):

| What | Value | Source |
| ---- | ----- | ------ |
| Endpoint | `POST /api/content-items`, multipart | `src/features/content-items/content-items.routes.ts` |
| Icon field name | `icon` (file part) | `content-items.routes.ts` lines 21–27, 55 |
| Missing icon | `kind=lang` with no `icon` part → **400** `BAD_REQUEST`, message `A language pack needs its icon. Attach a PNG as the "icon" field.` | `content-items.uploads.ts` `checkFiles`, line 184; `content-items.uploads.api.feature` line 29–41; `content-items.uploads.service.feature` line 66 |
| Non-PNG icon | **400** `BAD_REQUEST`, `The icon is not a PNG image` (checks the PNG signature) | `content-items.uploads.ts` `checkFiles` |
| Icon on engine/core | **400** `BAD_REQUEST`, `Only language packs have an icon` | same |
| Icon too large | over 2 MiB (`DEFAULT_UPLOAD_LIMITS.icon = 2 * 1024 * 1024`, refused when `size > limit`) → **413** `PAYLOAD_TOO_LARGE`, message `"icon" is larger than 2097152 bytes` | `content-items.routes.ts` line 27; `src/shared/http/multipart.ts` (`file.size > limit` → `PayloadTooLargeError`); `docs/openapi.yaml` `PayloadTooLarge` ("icon 2 MB") |
| Body | `{ "error": { "code": "<CODE>", "message": "<message>" } }` (no `details` here) | `src/shared/http/error-handler.ts` `envelope`, lines 21–24 and 105 |
| Header | `X-Request-Id` echoed on every answer | `src/shared/http/logging.ts` lines 181–189 |
| Order | `checkFiles` runs first in `store` (line 303), before the engine/language/core checks, so a missing icon is reported before a missing core | `content-items.uploads.ts` lines 303–310 |
| Side effects | a refused upload stores nothing and creates no version | `content-items.uploads.api.feature` scenario at line 29 |
| Idempotency fingerprint (server) | `kind`, `engineSlug`, `bookSlug`, `langCode`; the icon is **not** part of it | `content-items.uploads.ts` `fingerprintOf`, lines 94–99 |
| Auto-add | the server no longer adds new uploads to a manifest; `autoAddedTo` is always `null` | `content-items.uploads.ts` lines 397–407 |
| Timing | the refusal comes only after the whole multipart body (the ZIP, up to 200 MB) has been streamed | express-api `specs/029-language-apps/plan.md`, Hand-offs (not re-checked in the multipart code) |

How this app shows it (checked in this repo): `src/shared/api/http/transport.ts` turns the envelope into
`ApiError(message, status)` and appends ` (request <id>)` when `X-Request-Id` is present (`withRequestId`, line 114).
A 400 or 413 is a definite refusal, so `uploads.ts` (`outcomeUncertain`) drops that upload's idempotency key. The card
shows `errorMessage(e)` in an error toast, for example `The icon is not a PNG image (request r-1)`. Tests therefore
assert that the toast **contains** the server text.

**Unverified**: not run against a live API (verified by reading the merged code, its Gherkin scenarios and
`docs/openapi.yaml`); the "refused only after the ZIP is streamed" timing is taken from the express-api plan's hand-off
note.

## Technical Context

**Language/Version**: TypeScript (strict), React 19

**Primary Dependencies**: MUI, React Router v7 (existing; nothing added)

**Storage**: N/A

**Testing**: Jest + React Testing Library + `user-event`; `fakeFetch` / `renderHttpApp` for HTTP-level tests

**Target Platform**: browser (CMS web app)

**Project Type**: web application (front end only)

**Performance Goals**: N/A (no new code on the start-up path; the Upload page is already lazy)

**Constraints**: `npm run verify` green at every commit; no API change

**Scale/Scope**: 1 component, 1 model constant, 1 type, the mock API, 5 spec files, 4 older spec docs

## Reused patterns (no new pattern)

- **Required file**: every upload card checks its inputs at the top of `submit` and returns
  `toast.show('<message>', 'error')` before calling the API (`if (!zip) return toast.show('Choose a ZIP', 'error')`;
  `LanguagePackCard` also checks the language). The icon presence and size checks are two more lines of the same kind,
  after the language check.
- **Size check before upload**: `src/shared/lib/media.ts` already checks size in the browser before sending
  ("checking first spares a doomed upload"), with `file.size > MAX_MEDIA_BYTES` (5 MB, phonics media). That constant
  is a different limit, so it is not reused. The icon limit goes next to the other upload rules as
  `MAX_ICON_BYTES = 2 * 1024 * 1024` in `src/features/upload/model/uploadRules.ts`, with the same `size > limit`
  comparison as the server. It moves to `shared/` only if a second feature needs it (constitution II).
- **Hint under a field**: the cards have no per-field hint slot in `Field`. The engine card shows explanatory text as
  `<Typography variant="body2" color="textSecondary">` (the "managed by editors" note), and `CardDescription` renders
  the same Typography (but takes no `id`). The hint is that same Typography, placed inside the icon `Field` under the
  input, with an `id` (`${id}-icon-hint`). The input gets `aria-describedby` pointing at it (the shared `Input`
  forwards native ARIA attributes to the `<input>`). No new component.
- **Required-field labels**: required fields have plain labels ("ZIP file", "Language", "Core title"); optional ones say
  "(optional)". The icon becomes "App icon (PNG)". No `required` attribute and no asterisk: no card uses them.
- **Card title and region name**: each card's `aria-label` matches its title or the title's start ("Upload core content
  ZIP" for "Upload core content ZIP (engines with a core level)"). The language pack card's title and `aria-label`
  both become "Upload language pack (ZIP + app icon)". Tests that look the region up by name change with it:
  `UploadCards.spec.tsx` lines 85, 102, 110 and `App.spec.tsx` line 492. `CHANGELOG.md` line 245 ("language pack
  (+ icon) uploads") is a past release entry and stays as it is.
- **API errors**: every card does `catch (e) { toast.show(errorMessage(e), 'error') }`. AC5 needs no code, only tests.
- **Tests**: card tests drive the real page with the mock API (`renderRoute(<UploadPage />)`). A spy or a failing API
  is injected by replacing one `api.uploads` member, as the T040 test does with `uploadEngine`. HTTP-level behavior is
  tested in `App.spec.tsx` with `renderHttpApp` and route answers (`fx.errorJson`, `headers: { 'X-Request-Id': … }`).

## Callers and dependents of an optional icon

| Place | Today | Change |
| ----- | ----- | ------ |
| `src/shared/api/types.ts` `LanguagePackUpload.icon` | `File \| null` | `File` (this is the AC4 type) |
| `src/shared/api/http/uploads.ts` `uploadLanguagePack` | passes `u.icon` to the generic `upload(…, icon: File \| null = null)` | doc comment only |
| `src/shared/api/mock/catalog.ts` `uploadLanguagePack` | `hasIcon = upload.icon !== null` | `hasIcon` is always `true` |
| `src/features/upload/model/uploadRules.ts` | — | `MAX_ICON_BYTES` |
| `src/features/upload/components/UploadCards.tsx` `LanguagePackCard` | sends `icon.get()` (may be `null`); title "Upload language pack ZIP (+ icon)"; label "(optional)"; doc comment "optional" | title and `aria-label`, label, hint, presence and size checks, comment |
| `UploadCards.spec.tsx` | region "Upload language pack ZIP"; label "App icon PNG (optional)"; "requires a core for core-level engines" uploads without an icon | new region name and label; that test adds an icon; new tests for AC1, AC2, size, AC3 (spy), AC5 |
| `src/app/App.spec.tsx` "uploads a language pack with its icon to the server" | region "Upload language pack ZIP", label "App icon PNG (optional)" | new region name and label; a new HTTP-level AC5 test next to it |
| `src/shared/api/http/uploads.spec.ts` | "…and no icon when there is none"; 409 case with `icon: null`; T032 helper default `icon: null`; T039 "gives a removed icon and a replaced icon each their own key" | send an icon everywhere; rename the "no icon" case; T039 case becomes "gives a replaced icon its own key, and the first icon its first key again" |
| `src/shared/api/http/createHttpApi.spec.ts` | `icon: null` | an icon `File` |
| `src/shared/api/mock/createMockApi.spec.ts` | `base = { …, icon: null }` | an icon `File` |
| Inventory icon display (`PreviewThumb`: `item.hasIcon` → `<img src={iconUrl}>`, else the play glyph) | reads stored items | none: old items may still lack an icon |
| `specs/001-cms-frontend/spec.md` US5 intro ("with an optional icon"); scenarios 5–7 | historical | a one-line note pointing to spec 019 (scenario 7's "valid upload" now includes an icon) |
| `specs/001-cms-frontend/contracts/cms-api.md` line 68 (`icon?`) | historical | a one-line note pointing to spec 019 |
| `specs/003-http-client/research.md` R10 ("`icon` when present"), `contracts/http-mapping.md` row `icon?` | historical | a one-line note each, pointing to spec 019 |

`specs/003-http-client/test-plan.md` names the old test "…no icon when there is none". It is a dated record of that
feature's run, so it is left as it is (the new test plan records the renamed test).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check |
| --------- | ----- |
| I. Strict types | Pass. The type gets stricter (`File`); after `if (!png) return …` the value narrows to `File` without a cast. |
| II. Feature-driven | Pass. Changes stay in `src/features/upload/` and `src/shared/api/`; `MAX_ICON_BYTES` stays in the feature's `model/` (one consumer). |
| III. Colocated behavior tests | Pass. Every AC maps to an `it(...)` in the colocated spec files (see tasks); tests first. |
| IV. Green build | Pass. `npm run verify` before every commit; the type change and its test updates land in one commit so typecheck stays green. |
| V. Component-driven UI | Pass. Existing `Field`/`Input`/`Typography`/toast; colors from the theme (`textSecondary`). |
| VI. Accessibility | Pass. The field keeps its `<label for>`; the hint is its accessible description (`aria-describedby`); errors use the existing toast. The existing axe check of `/upload` (`src/app/a11y.spec.tsx`) keeps running. |
| VII. Simplicity & performance | Pass. Two guard lines and a constant; nothing on the start-up path. |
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
├── features/upload/
│   ├── components/UploadCards.tsx       # LanguagePackCard: title, label, hint, checks, doc comment
│   ├── components/UploadCards.spec.tsx  # AC1, AC2, size, AC3, AC5
│   └── model/uploadRules.ts             # MAX_ICON_BYTES
├── shared/api/
│   ├── types.ts                         # LanguagePackUpload.icon: File (AC4)
│   ├── http/uploads.ts                  # doc comment only
│   ├── http/uploads.spec.ts             # AC4 cases
│   ├── http/createHttpApi.spec.ts
│   ├── mock/catalog.ts                  # hasIcon always true
│   └── mock/createMockApi.spec.ts
└── app/App.spec.tsx                     # region name and label; HTTP-level AC5 test
```

**Structure Decision**: existing feature `src/features/upload/` and the shared API layer `src/shared/api/`.

## Delivery order

1. **US1 first** (card title, label, hint, checks and tests, T002). The presence check narrows the icon to `File` in
   the card, which the current `File | null` type accepts, so this commit compiles on its own.
2. **US2 next** (type `File`, mock, client comment, and every spec that passed `icon: null`, T003). The type change
   breaks compilation of each caller that passes `null`, so all of them move in this one commit. Because the card
   already passes a `File` after step 1, the card does not change here.
3. Older spec notes, then CHANGELOG and test plan.

T002 and T003 stay two commits. Reverting T003 alone leaves a working card (the old type still accepts a `File`);
reverting T002 alone fails typecheck once T003 is in, so revert T003 before T002.

## Follow-ups (out of scope)

- **Mock auto-add mismatch** (pre-existing, separate ticket): `mockUploads.uploadLanguagePack` in
  `src/shared/api/mock/catalog.ts` (line 465) still calls `autoAddToAllDevelopment`, but the server stopped
  auto-adding uploads in express-api spec 028 (`autoAddedTo` always `null`, `content-items.uploads.ts` lines 397–407).
  `createMockApi.spec.ts` asserts the auto-add. Not changed here.
- **Server wording** (possible API ticket): "A language pack needs its icon. Attach a PNG as the "icon" field." and
  the 413 `"icon" is larger than 2097152 bytes` are developer-facing (spec, Known limitations).

## Cross-project needs

None. The API contract above is already merged; this feature only consumes it.
