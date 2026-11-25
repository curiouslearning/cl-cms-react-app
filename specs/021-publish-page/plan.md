# Implementation Plan: Basic Publish page (live revision and Publish button)

**Branch**: `claude/clt-211-publish-page-51d76f` | **Date**: 2026-11-25 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/021-publish-page/spec.md`; API contract
[contracts/revisions-api.md](contracts/revisions-api.md) (API spec 032, CLT-209).

## Summary

Replace the Publish page's content (CMS reconciliation, PUBLIC delivery, bucket table) with the v2 revision model: read
`GET /api/revisions/live` and show the live revision, its warnings and any running publish; for editors, a Publish
button that confirms and calls `POST /api/revisions`, then reports success or a plain-words failure that says whether
the live content changed (AC3 as amended). A new `revisions` namespace in `CmsApi`, with its HTTP client and an
in-memory mock that can answer every outcome. The delivery banner is hidden on this page only. The old delivery code
stays in place for CLT-221 to delete.

## Technical Context

**Language/Version**: TypeScript 5 (strict, the flags in Constitution I), React 19

**Primary Dependencies**: MUI 9 (`@mui/material`), react-router 7. No new dependency.

**Storage**: N/A (the API owns revisions; the mock keeps them in memory)

**Testing**: Jest + jsdom, React Testing Library, `user-event`, `jest-axe`; `fakeFetch` for the HTTP client

**Target Platform**: evergreen browsers (the CMS web app)

**Project Type**: web front end (single project)

**Performance Goals**: no start-up cost: everything new loads with the lazy Publish page chunk (≤ 150 kB gzip initial
JS stays as is)

**Constraints**: the POST is sent without a body and without `Authorization` (session cookie only, AC10); the page
never claims "did not change" when files were written (AC3 amendment)

**Scale/Scope**: one page, two endpoints, one mock namespace

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check |
| --- | --- |
| I. Strict types | New types and decoders in `types.ts` / `http/revisions.ts`; error `details` read through a typed reader (`revisionErrors.ts`) with `unknown` narrowing; outcomes are a discriminated union handled with `never` checks. ✅ |
| II. Feature architecture | Page in `src/features/publish/` (components, model, `index.ts` unchanged); client in `src/shared/api/{http,mock}`. `model/publishOutcome.ts` is pure TS. No deep imports across features (`@/features/auth` via its index). ✅ |
| III. Colocated behaviour tests | `PublishPage.spec.tsx`, `publishOutcome.spec.ts`, `revisionErrors.spec.ts`, `http/revisions.spec.ts`, `mock/revisions.spec.ts`; `it` names follow the acceptance scenarios; red first. ✅ |
| IV. Green build | `npm run verify` before each task commit. ✅ |
| V. MUI + theme | Shared `SectionCard`, `Button`, `ErrorText`, `Muted`, `LocalTime`, the shared confirm dialog; colours from the theme only. ✅ |
| VI. Accessibility | The page is already in `src/app/a11y.spec.tsx` for each role; the page spec adds axe checks for the outcomes and the confirm dialog. Results are announced (`role="status"` / `role="alert"`). ✅ |
| VII. Simplicity & performance | No polling, no data layer; the page stays lazy; the confirm dialog is the existing lazy one. ✅ |
| VIII. Spec-driven | This flow; one commit per task. ✅ |
| IX. Dependencies | None added. ✅ |

**Target folder**: `src/features/publish/`.

## Project Structure

### Documentation (this feature)

```text
specs/021-publish-page/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/revisions-api.md   # copied from the API (spec 032)
├── checklists/requirements.md
├── tasks.md
└── test-plan.md                 # last task
```

### Source Code

```text
src/shared/api/
├── types.ts                 # + Revision, RunningRevision, LiveRevision, MissingFile, …
├── CmsApi.ts                # + RevisionsApi, CmsApi.revisions
├── revisionErrors.ts        # NEW: typed reader of a publish refusal (code + details)
├── index.ts                 # + exports
├── http/revisions.ts        # NEW: GET /api/revisions/live, POST /api/revisions
├── http/createHttpApi.ts    # + revisions
└── mock/revisions.ts        # NEW: in-memory revisions (+ db.ts, seed.ts, createMockApi.ts control)
src/test/contractFixtures.ts # + revision JSON fixtures
src/features/publish/
├── model/publishOutcome.ts  # NEW: refusal → plain words, live-changed rule (D1–D3)
└── components/
    ├── PublishPage.tsx      # REWRITTEN: live revision, running, Publish, outcome
    ├── LiveRevision.tsx     # NEW: the "Live revision" card body
    └── PublishResult.tsx    # NEW: the success / failure message
src/app/layout/DeliveryBannerSlot.tsx  # hidden on /publish (D6)
```

**Structure Decision**: the existing feature folder and the shared API layer, as in specs 017 to 020.

## Design notes

- **Client**: `revisions.live()` decodes `LiveRevision`; `revisions.publish()` sends `POST /api/revisions` with no body
  (the transport then sends no `Content-Type`) and decodes the 201 `Revision`. Refusals arrive as `ApiError` with
  `code` and `details` (the transport keeps both; a 422's object `details` yields no `issues`).
- **Reading refusals** (`revisionErrors.ts`): `readPublishError(error)` returns a union keyed by code
  (`PUBLISH_RUNNING`, `PUBLISH_TAKEN_OVER`, `NOTHING_TO_PUBLISH`, `MISSING_FILES`, `V2_INVALID_FILE`,
  `STORAGE_UNAVAILABLE`, `PUBLISH_WRITE_FAILED`, `PUBLISH_INTERRUPTED`, `other`, `no-answer`), with each code's details
  narrowed and malformed details tolerated (fields fall back, never throw).
- **Plain words** (`publishOutcome.ts`): `describeFailure(read)` → `{ headline, detail?, missing[], live: 'unchanged' |
  'changed' | 'unknown', changedCount? }`. `live` is `changed` when `liveChanged === true` or (taken over) `written`
  non-empty / `indexWritten`; `unknown` for no answer; `unchanged` otherwise. The page renders "The live content did not
  change." only for `unchanged`.
- **Page state**: `status` (loading | error | ready {live, running}), `publishing` boolean, `result` (none | published
  Revision | failed outcome). After a failure or `PUBLISH_RUNNING` the page re-reads the status (D4).
- **Banner**: `DeliveryBannerSlot` reads the location and renders nothing on `/publish`.
- **Mock**: `db.revisions = { list, running, nextFailure }`; publish is editor-only (403 otherwise), refuses with
  `PUBLISH_RUNNING` while `running` is set, throws `nextFailure` once when set (taking a revision number, as the API),
  answers `NOTHING_TO_PUBLISH` when no language is active, else records a published revision with the counts of active
  languages and apps. Control: `failNextRevision({ status, code, message, details })`.

## Complexity Tracking

No violations.
