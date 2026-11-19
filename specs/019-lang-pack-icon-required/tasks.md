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

## Phase 1: Setup

- [X] T001 Spec artifacts: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `quickstart.md`,
  `contracts/upload-language-pack.md`, `checklists/requirements.md`, `tasks.md` in
  `specs/019-lang-pack-icon-required/` (`docs` commit)

No foundational phase: nothing blocks both stories beyond what exists.

---

## Phase 2: User Story 1 - An editor cannot upload a language pack without its icon (Priority: P1) MVP

**Goal**: the card labels the icon as required, refuses to submit without it, and still shows server refusals.

**Independent Test**: `npx jest src/features/upload src/app/App.spec.tsx`

- [ ] T002 [US1] Language pack card requires the icon. Tests first in
  `src/features/upload/components/UploadCards.spec.tsx` (run red, then implement):
  - AC1 `it('labels the app icon as required, without "(optional)"')`: the field is found by label "App icon PNG", and
    `queryByLabelText('App icon PNG (optional)')` finds nothing.
  - AC2 `it('asks for an app icon before uploading a language pack, and sends nothing')`: engine
    `feed-the-monster — no core`, language `zu`, ZIP, no icon → "Choose an app icon PNG" shown;
    `controls.db.items` length unchanged; also with an injected `uploadLanguagePack` `jest.fn` → not called.
  - AC3: the existing `it('uploads a language pack with an icon, and needs a language')` uses the new label and still
    expects "Language pack uploaded (development)" and `hasIcon: true`; add that the ZIP and icon inputs are cleared
    after success.
  - AC5 `it('shows the server\'s message when it still refuses the icon')`: inject `uploadLanguagePack` rejecting with
    `new ApiError('A language pack needs its icon. Attach a PNG as the "icon" field.', 400)` (the T040 injection
    pattern) → that text is shown.
  - Keep `it('requires a core for core-level engines')` meaningful: it now also uploads an icon, so the request reaches
    the mock and its core message is shown.
  - `src/app/App.spec.tsx` "uploads a language pack with its icon to the server": label → "App icon PNG".
  Implementation in `src/features/upload/components/UploadCards.tsx` (`LanguagePackCard`): after the language check,
  `const png = icon.get(); if (!png) return toast.show('Choose an app icon PNG', 'error')`, pass `icon: png`; label
  "App icon PNG"; doc comment "with its required app icon (spec 019; US5 scenarios 5–7 of spec 001)". (`feat`)

**Checkpoint**: the form blocks an upload without an icon; everything else behaves as before.

---

## Phase 3: User Story 2 - The upload client cannot send a language pack without an icon (Priority: P2)

**Goal**: `LanguagePackUpload.icon` is `File`; every caller and spec sends an icon.

**Independent Test**: `npm run typecheck && npx jest src/shared/api`

- [ ] T003 [US2] Make the icon required in the upload type. Tests first:
  - `src/shared/api/http/uploads.spec.ts`: rename "sends the book slug for a core-level engine, and no icon when there
    is none" to `it('sends the book slug and the icon for a core-level engine')` (sends `png()`, expects `bookSlug`
    and an `icon` File named `icon.png`); the 409 case sends `png()`; the T032 `lang()` helper defaults to
    `icon: png()`; the T039 case "gives a removed icon and a replaced icon each their own key" becomes
    `it('gives a replaced icon its own key, and the first icon its first key again')` (first, second, first →
    `key-1`, `key-2`, `key-1`); add a type-level case
    `it('does not accept a language pack upload without an icon (spec 019)')` holding an object without `icon`
    under `// @ts-expect-error icon is required for language packs (spec 019, CLT-206)`, so typecheck fails if the
    type ever loosens.
  - `src/shared/api/http/createHttpApi.spec.ts` and `src/shared/api/mock/createMockApi.spec.ts`: replace `icon: null`
    with a PNG `File`.
  Implementation: `src/shared/api/types.ts` `LanguagePackUpload.icon: File`; `src/shared/api/mock/catalog.ts`
  `uploadLanguagePack` stores `hasIcon: true`; `src/shared/api/http/uploads.ts` doc comment of `httpUploads` notes
  that a language pack always carries its icon (the generic `upload()` keeps `File | null` for engine/core). The card
  is not touched (T002 already passes a `File`). (`feat`)

**Checkpoint**: typecheck rejects any language pack upload without an icon; all specs green.

---

## Phase 4: Polish & Cross-Cutting Concerns

- [ ] T004 [P] Notes in older specs (FR-007): one dated line each, pointing to spec 019, in
  `specs/001-cms-frontend/spec.md` (User Story 5 intro, "with an optional icon"; scenario 7's valid upload now
  includes an icon), `specs/003-http-client/research.md` (R10, "`icon` when present") and
  `specs/003-http-client/contracts/http-mapping.md` (the `uploads.uploadLanguagePack` row, `icon?`). Leave
  `specs/003-http-client/test-plan.md` unchanged. (`docs`)
- [ ] T005 Update `CHANGELOG.md` under `## [Unreleased]` → `Changed`: the language pack upload now requires its app
  icon, with links to `specs/019-lang-pack-icon-required/spec.md` and CLT-238. (`docs`)
- [ ] T006 Generate `specs/019-lang-pack-icon-required/test-plan.md` from `.specify/templates/test-plan-template.md`:
  traceability AC1–AC5 / FR-001–FR-007 → spec file → test name, coverage from `npm run test:coverage`, latest
  `npm run verify`, manual checks from `quickstart.md`. (`docs`)

---

## Traceability

| AC (ticket) | Spec | Task | Test |
| ----------- | ---- | ---- | ---- |
| AC1 label required | US1-1, FR-001 | T002 | `UploadCards.spec.tsx` "labels the app icon as required…" |
| AC2 blocked, no request | US1-2, FR-002 | T002 | `UploadCards.spec.tsx` "asks for an app icon before uploading…" |
| AC3 works with icon | US1-3, FR-003 | T002 | `UploadCards.spec.tsx` "uploads a language pack with an icon…"; `App.spec.tsx` "uploads a language pack with its icon to the server" |
| AC4 client type, specs | US2-1..3, FR-004 | T003 | `uploads.spec.ts` renamed cases + `@ts-expect-error` case |
| AC5 server 400 shown | US1-4, FR-005 | T002 | `UploadCards.spec.tsx` "shows the server's message…" |
| (scope) engine/core unchanged | FR-006 | T002, T003 | existing engine/core tests stay green |
| (docs) older specs | FR-007 | T004 | review |

## Dependencies & Execution Order

- T001 → T002 → T003 → T004 → T005 → T006.
- T003 depends on T002: the type change needs the card to pass a `File`, which T002's guard provides.
- T004 touches only older spec docs and can go any time after T001 ([P]); it is listed after the code for review.
- Reverting: T003 can be reverted alone; reverting T002 needs T003 reverted first.

## Implementation Strategy

MVP is T002 (the editor-facing block). T003 hardens it for every caller. T004–T006 close the feature. No parallel
agents (Miguel's machine runs one agent at a time).
