---
description: "Task list for spec 019: language pack upload requires the app icon"
---

# Tasks: Language pack upload requires the app icon

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/upload-language-pack.md](contracts/upload-language-pack.md)

**Jira**: [CLT-238](https://curiouslearning.atlassian.net/browse/CLT-238)

**Tests**: required (constitution III): each story's `it(...)` cases are written first, run red, then made green, in
the same task commit.

## Format: `[ID] [P?] [Story] Description`

One commit per task (`<type>(019-lang-pack-icon-required): <TaskID> <summary>`, footer
`Spec: specs/019-lang-pack-icon-required/tasks.md#<TaskID>` and `Refs: CLT-238`). `npm run verify` before each commit.
All UI wording below was accepted by Miguel on 2026-11-19 (spec Assumptions); if it changes later, update the spec
first, then these tasks.

## Phase 1: Setup

- [X] T001 Spec artifacts: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `quickstart.md`,
  `contracts/upload-language-pack.md`, `checklists/requirements.md`, `tasks.md` in
  `specs/019-lang-pack-icon-required/` (`docs` commit; review fixes in a follow-up `docs` commit)

No foundational phase: nothing blocks both stories beyond what exists.

---

## Phase 2: User Story 1 - An editor cannot upload a language pack without its icon (Priority: P1) MVP

**Goal**: the card says the icon is required and why, refuses to submit without it or with one over 2 MB, sends it
when present, and still shows server refusals.

**Independent Test**: `npx jest src/features/upload src/app/App.spec.tsx src/app/a11y.spec.tsx`

- [X] T002 [US1] Language pack card requires the icon. Tests first (run red, then implement):
  - In `src/features/upload/components/UploadCards.spec.tsx`, look the card up by its new region name
    "Upload language pack (ZIP + app icon)" (lines 85, 102, 110), then:
    - AC1 `it('says the app icon is required and why')`: the card's heading reads "Upload language pack (ZIP + app
      icon)"; `getByLabelText('App icon (PNG)')` finds the field and `toHaveAccessibleDescription('Needed for every new
      version. Without it, the app is hidden from learners.')`; `queryByLabelText('App icon PNG (optional)')` finds
      nothing.
    - AC2 `it('asks for an app icon before uploading a language pack, and sends nothing')`: engine
      `feed-the-monster — no core`, language `zu`, ZIP, no icon → "Choose an app icon (PNG). Every new version needs
      one." shown; an injected `uploadLanguagePack` `jest.fn` is not called.
    - FR-003 `it('refuses an app icon over 2 MB before uploading, and sends nothing')`: icon of `2 * 1024 * 1024 + 1`
      bytes → "The app icon must be 2 MB or smaller."; the spy is not called. Also a 2 MB icon (exactly
      `2 * 1024 * 1024` bytes) goes through (the spy is called).
    - AC3: the existing `it('uploads a language pack with an icon, and needs a language')` uses the new label and wraps
      `uploadLanguagePack` in a spy that delegates to the mock; it asserts the spy was called with
      `expect.objectContaining({ icon: expect.any(File) })` (the mock's `hasIcon: true` alone proves nothing after
      T003), still expects "Language pack uploaded (development)", and that the ZIP and icon inputs are cleared.
    - AC5 `it('shows the server\'s message when it refuses the icon')`: inject `uploadLanguagePack` rejecting with
      `new ApiError('The icon is not a PNG image (request r-1)', 400)` (the T040 injection pattern); assert a toast
      **containing** "The icon is not a PNG image".
    - Keep `it('requires a core for core-level engines')` meaningful: it now also uploads a small icon, so the request
      reaches the mock and its core message is shown.
  - In `src/app/App.spec.tsx`:
    - "uploads a language pack with its icon to the server" (around line 490): region name "Upload language pack (ZIP +
      app icon)", label "App icon (PNG)"; it keeps asserting `form.get('icon')` is a `File` (HTTP-level proof of AC3).
    - New, next to it, AC5 `it('shows the server\'s refusal of the icon with its request id')`: `renderHttpApp` with
      `'POST /api/content-items': { status: 400, headers: { 'X-Request-Id': 'r-1' }, json: fx.errorJson('BAD_REQUEST',
      'The icon is not a PNG image') }`; fill engine, language, ZIP and an icon; expect
      "The icon is not a PNG image (request r-1)".
  Implementation:
  - `src/features/upload/model/uploadRules.ts`: `export const MAX_ICON_BYTES = 2 * 1024 * 1024` (matches the API's
    icon limit; doc comment cites `DEFAULT_UPLOAD_LIMITS.icon`).
  - `src/features/upload/components/UploadCards.tsx` (`LanguagePackCard`): after the language check,
    `const png = icon.get()`; `if (!png) return toast.show('Choose an app icon (PNG). Every new version needs one.',
    'error')`; `if (png.size > MAX_ICON_BYTES) return toast.show('The app icon must be 2 MB or smaller.', 'error')`;
    pass `icon: png`. Title and `aria-label` "Upload language pack (ZIP + app icon)". Label "App icon (PNG)". Under
    the input, inside the same `Field`, `<Typography id={`${id}-icon-hint`} variant="body2" color="textSecondary">`
    with the hint, and `aria-describedby={`${id}-icon-hint`}` on the input. Doc comment: "with its required app icon
    (spec 019; US5 scenarios 5–7 of spec 001)". (`feat`)

**Checkpoint**: the form blocks an upload without an icon or with one over 2 MB; everything else behaves as before.

---

## Phase 3: User Story 2 - The upload client cannot send a language pack without an icon (Priority: P2)

**Goal**: `LanguagePackUpload.icon` is `File`; every caller and spec sends an icon.

**Independent Test**: `npm run typecheck && npx jest src/shared/api`

- [X] T003 [US2] Make the icon required in the upload type (AC4; the type lives in `src/shared/api/types.ts`, not in
  `uploads.ts`). Tests first:
  - `src/shared/api/http/uploads.spec.ts`: rename "sends the book slug for a core-level engine, and no icon when there
    is none" to `it('sends the book slug and the icon for a core-level engine')` (sends `png()`, expects `bookSlug`
    and an `icon` File named `icon.png`); the 409 case sends `png()`; the T032 `lang()` helper defaults to
    `icon: png()`; the T039 case "gives a removed icon and a replaced icon each their own key" becomes
    `it('gives a replaced icon its own key, and the first icon its first key again')` (first, second, first →
    `key-1`, `key-2`, `key-1`; the reason is research R4); add a type-level case
    `it('does not accept a language pack upload without an icon (spec 019)')` holding an object without `icon`
    under `// @ts-expect-error icon is required for language packs (spec 019, CLT-206)`, so typecheck fails if the
    type ever loosens.
  - `src/shared/api/http/createHttpApi.spec.ts` and `src/shared/api/mock/createMockApi.spec.ts`: replace `icon: null`
    with a PNG `File`.
  Implementation: `src/shared/api/types.ts` `LanguagePackUpload.icon: File`; `src/shared/api/mock/catalog.ts`
  `uploadLanguagePack` stores `hasIcon: true` (the auto-add to "all-development" stays; out of scope, plan
  "Follow-ups"); `src/shared/api/http/uploads.ts` doc comment of `httpUploads` notes that a language pack always
  carries its icon and why the fingerprint keeps the icon's identity (research R4); the generic `upload()` keeps
  `File | null` for engine/core. The card is not touched (T002 already passes a `File`). (`feat`)

**Checkpoint**: typecheck rejects any language pack upload without an icon; all specs green.

T002 and T003 stay two commits. Revert T003 before T002 (T002 alone reverted would leave T003's type without a card
that narrows to `File`).

---

## Phase 4: Polish & Cross-Cutting Concerns

- [X] T004 [P] Notes in older specs (FR-008): one dated line each, pointing to spec 019, in
  `specs/001-cms-frontend/spec.md` (User Story 5 intro, "with an optional icon"; scenario 7's valid upload now
  includes an icon), `specs/001-cms-frontend/contracts/cms-api.md` (line 68, `icon?` for
  `uploads.uploadLanguagePack`), `specs/003-http-client/research.md` (R10, "`icon` when present") and
  `specs/003-http-client/contracts/http-mapping.md` (the `uploads.uploadLanguagePack` row, `icon?`). Leave
  `specs/003-http-client/test-plan.md` and the past `CHANGELOG.md` entry ("language pack (+ icon) uploads")
  unchanged. (`docs`)
- [X] T005 Update `CHANGELOG.md` under `## [Unreleased]` → `Changed`: the language pack upload now requires its app
  icon (title, label, hint, missing and oversized icon refused in the form), with links to
  `specs/019-lang-pack-icon-required/spec.md` and CLT-238. (`docs`)
- [X] T006 Generate `specs/019-lang-pack-icon-required/test-plan.md` from `.specify/templates/test-plan-template.md`:
  traceability AC1–AC5 / FR-001–FR-008 → spec file → test name, coverage from `npm run test:coverage`, latest
  `npm run verify`, manual checks from `quickstart.md`, known limitations from the spec. (`docs`)

---

## Traceability

| AC (ticket) | Spec | Task | Test |
| ----------- | ---- | ---- | ---- |
| AC1 label required (+ title, hint) | US1-1, FR-001 | T002 | `UploadCards.spec.tsx` "says the app icon is required and why"; axe on `/upload` in `a11y.spec.tsx` |
| AC2 blocked, no request | US1-2, FR-002 | T002 | `UploadCards.spec.tsx` "asks for an app icon before uploading…" |
| (review) icon over 2 MB blocked | US1-3, FR-003 | T002 | `UploadCards.spec.tsx` "refuses an app icon over 2 MB…" |
| AC3 works with icon | US1-4, FR-004 | T002 | `UploadCards.spec.tsx` "uploads a language pack with an icon…" (spy called with `icon: expect.any(File)`); HTTP-level proof: `App.spec.tsx` "uploads a language pack with its icon to the server" (`form.get('icon')`, line 502) |
| AC4 client type, specs | US2-1..3, FR-005 | T003 | `uploads.spec.ts` renamed cases + `@ts-expect-error` case |
| AC5 server refusal shown (+ edge case: files kept after a refused upload) | US1-5, FR-006 | T002, QA follow-up | `UploadCards.spec.tsx` "shows the server's message when it refuses the icon" (contains; both file inputs keep their files); `App.spec.tsx` "shows the server's refusal of the icon with its request id" |
| (scope) engine/core unchanged | FR-007 | T002, T003 | existing engine/core tests stay green |
| (docs) older specs | FR-008 | T004 | review |

## Dependencies & Execution Order

- T001 → T002 → T003 → T004 → T005 → T006.
- T003 depends on T002: the type change needs the card to pass a `File`, which T002's check provides.
- T004 touches only older spec docs and can go any time after T001 ([P]); it is listed after the code for review.

## Implementation Strategy

MVP is T002 (the editor-facing block). T003 hardens it for every caller. T004–T006 close the feature. No parallel
agents (Miguel's machine runs one agent at a time).
