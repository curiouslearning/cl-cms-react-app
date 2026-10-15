---
description: "Task list for the HTTP client"
---

# Tasks: HTTP Client for the CMS API

**Input**: Design documents from `specs/003-http-client/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[contracts/http-mapping.md](./contracts/http-mapping.md)

**Tests**: required by Constitution III. Each task writes its colocated `*.spec.ts(x)` cases first, then implements.
Test and code ship in the same commit, so every commit passes `npm run verify`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task serves (US1–US4)

---

## Phase 1: Setup (US3)

- [X] T001 [US3] Typed `ImportMetaEnv` in `src/vite-env.d.ts` (`VITE_API_MODE?: string`, validated to `'mock' | 'http'`
  by `apiMode()`; `VITE_API_BASE_URL?: string`), used by `ApiEnv` in `src/shared/api/createApi.ts`; dev and preview proxy in
  `vite.config.ts` (`/api`, `/health` → `CMS_API_PROXY_TARGET`, default `http://localhost:3000`). `vite.config.ts` is
  outside Jest's `src` root, so the proxy is checked by the type check, the build and the quickstart; the env typing
  by `createApi.spec.ts`
- [X] T002 [US3] Annotated `.env.example` (every variable: purpose, required, default, example; the `VITE_*` = public
  warning) and `env.README.md` (mock mode, local HTTP mode against `cl-cms-express-api`, production per decision M1)

---

## Phase 2: Foundational (blocks US1, US2)

- [X] T003 [P] Decoders in `src/shared/api/http/decode.ts` (`string`, `number`, `boolean`, `nullable`, `array`,
  `object`, `oneOf`, `optional`), `DecodeError` with the field path, with `decode.spec.ts`
- [X] T004 Transport in `src/shared/api/http/transport.ts`: `createTransport({ baseUrl, fetch })` with
  `credentials: 'include'`, JSON bodies, query strings, `NetworkError` (cause), 401 → `SessionExpiredError` (unless
  allowed), the error envelope, 204, malformed 2xx → "unexpected answer" `ApiError`; the recording `fakeFetch` in
  `src/test/fakeFetch.ts`; with `transport.spec.ts`
- [X] T005 [P] Contract DTO decoders in `src/shared/api/http/dto.ts` (session, language, engine, content item,
  content ref, reserved engine/core, manifest summary/detail/resolved entry, delivery status, changes, token,
  created token, user), mapping onto `CmsApi` types, with `dto.spec.ts`

---

## Phase 3: User Story 1 - Sign in against the server (P1) 🎯 MVP

- [X] T006 [US1] `src/shared/api/http/session.ts`: `getSession` (`GET /api/me`, provider remembered, `configured`
  derived), `signOut` (`DELETE /api/session`), `signIn` getter (mock → `POST /api/session {role}`; Google →
  placeholder redirect), with `session.spec.ts`
- [X] T007 [US1] Compose `createHttpApi` from the namespaces (the rest still pending; `fetch` defaults to the
  browser's and is injectable), a `renderHttpApp()` test helper, and an app-level flow in `src/app/App.spec.tsx`: HTTP mode against a fake server shows the role
  picker, signs in, shows Languages, signs out (US1 scenarios 1–5)

---

## Phase 4: User Story 2 - Every supported section (P1)

- [X] T008 [P] [US2] `languages.ts` (5 methods) with `languages.spec.ts`, wired into `createHttpApi`
- [X] T009 [P] [US2] `content.ts` (7 methods) with `content.spec.ts`, wired into `createHttpApi`
- [X] T010 [P] [US2] `slugs.ts` (4 methods) with `slugs.spec.ts`, wired into `createHttpApi`
- [X] T011 [P] [US2] `manifests.ts` (7 members, `publicUrl` from remembered answers in `memory.ts`) with
  `manifests.spec.ts`, wired into `createHttpApi`
- [X] T012 [P] [US2] `publish.ts` (4 methods, remembers `publicBaseUrl` for the `publicUrl` fallback) with
  `publish.spec.ts`, wired into `createHttpApi`
- [X] T013 [P] [US2] `tokens.ts` (5 methods) with `tokens.spec.ts`, wired into `createHttpApi`
- [X] T014 [P] [US2] `users.ts` (4 methods) with `users.spec.ts`, wired into `createHttpApi`
- [X] T015 [US2] Check the full member list in `createHttpApi.spec.ts` (44 members: 37 requests with their method and
  path, 2 synchronous, 5 stubs; each namespace was wired by its own task) and app-level HTTP flows across sections in
  `App.spec.tsx` (US2 scenarios 1–5)

---

## Phase 5: User Story 4 - Pending operations (P3)

- [X] T016 [US4] The five stubs in `createHttpApi.ts` (uploads and `previewInfo` → `NotImplementedError`,
  `iconUrl` → unloadable image) with `createHttpApi.spec.ts` (US4 scenarios 1–3)

Unblocked by contract v0.3.0 (2026-10-02; the API finished its specs 002–004). T016's stubs are replaced:

- [X] T027 [US4] Transport for v0.3.0: `FormData` bodies, extra request headers, `Retry-After` on 429/409 ("Try again in
  N s."), `X-Request-Id` on failures (`ApiError.requestId`, appended to 5xx/429/unexpected-answer messages), with cases
  in `transport.spec.ts` and `errors.spec.ts`
- [X] T017 [US4] `content.iconUrl(id)` → `/api/content-items/{id}/icon`, with `content.spec.ts`
- [X] T018 [US4] `content.previewInfo(id)` → `POST /api/content-items/{id}/previews` + pre-flight `GET entryUrl`, with
  `content.spec.ts`; check the preview log accepts messages from the sandbox's opaque origin (`PreviewDialog.spec.tsx`)
- [X] T019 [US4] `uploads.ts`: `uploadEngine` (multipart, `Idempotency-Key` per `File` until a definite answer), with
  `uploads.spec.ts`
- [X] T020 [US4] `uploads.uploadCore` with `uploads.spec.ts`
- [X] T021 [US4] `uploads.uploadLanguagePack` (icon, `bookSlug` only when set) with `uploads.spec.ts`
- [X] T028 [US4] Member table for 44 operations in `createHttpApi.spec.ts` (41 requests, 3 synchronous, no stubs;
  kept up to date by T017–T021) and
  app-level HTTP flows for an upload, an icon and a preview in `App.spec.tsx` (US4 scenarios 1–5)

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T022 [P] Docs: point `specs/001-cms-frontend/contracts/cms-api.md` at the API's contract as the one both
  projects follow; update `README.md` (server mode, proxy, settings)
- [X] T023 Run `npm run verify` and `npm run test:coverage`; record the numbers, check the entry chunk budget
- [X] T029 Re-run `npm run verify` and `npm run test:coverage` after the v0.3.0 tasks; record the numbers
- [X] T024 Update `CHANGELOG.md` under `[Unreleased]`
- [X] T025 Generate `specs/003-http-client/test-plan.md` (final task)

### Added during implementation

- [X] T026 Fix T007: `SignInPage.spec.tsx` still expected the POC's Google address (`/admin/auth/login`) from the
  old placeholder client, so T007 was committed with one failing spec (its verify ran alongside the commit instead of
  before it). The spec now expects the HTTP client's placeholder, `/api/session/google`
- [X] T030 Fix T022: `README.md` still said uploads, icons and the preview wait for the API's next spec, which contract
  v0.3.0 and T017–T021 made untrue. It now describes them, the idempotent uploads, rate-limit messages and request ids

### Added after QA (PASS WITH ISSUES, 2026-10-02)

- [X] T031 Fix T005/T011: an unknown free-text `userType` was read as `null`, so any manifest save erased it.
  `ManifestEntry.userType` is now `EntryUserType` (known value or any text), `dto.ts` keeps the string, and
  `EntryParts.tsx` shows it as "(unknown: <value>)" and sends it back (page change authorized under FR-011). Tests:
  `dto.spec.ts` and an app-level round trip (load `teacher`, rename, PATCH still says `teacher`)

- [X] T032 Fix T019: a 409 without `Retry-After` ("key already used for a different upload", "no longer exists")
  kept the key, so every resubmission failed the same way, and the key followed the `File` only, so changing a field
  reused it. A 409 is now uncertain only with `Retry-After` (`ApiError.retryAfter`), and the key is bound to the file
  plus kind, fields and icon. `uploads.spec.ts` no longer codifies the stuck 409 and covers both scenarios

- [X] T033 Fix spec 001 T035: when the 25 s watchdog fired, `PreviewDialog` removed the game frame, so a slow game (or
  one whose console bridge speaks late) could never be seen booting. As in the POC (`adminUi.ts` `openPreview`), the
  frame now stays and the hung message shows above it; the watchdog itself is unchanged. `PreviewDialog.spec.tsx`
  covers late output after the watchdog and all four bridge levels in the POC shape (`lib/htmlPatch.ts`)

- [X] T034 Fix T005: the `role`, `orientation` and `channel` decoders turned a missing field or a wrong type into a
  default (`contributor`, `portrait`, `production`), hiding malformed answers (FR-006). A new `knownOr()` decoder
  normalizes unknown **strings** only; anything else fails decoding. Cases in `decode.spec.ts` and `dto.spec.ts`

- [X] T035 Fix T018: the preview iframe relied on the API's CSP alone. It now also carries
  `sandbox="allow-scripts allow-pointer-lock allow-popups"` (the API's CSP). `allow="autoplay; fullscreen; microphone"`
  stays: the POC's frame had exactly that list (`adminUi.ts`, `#preview-frame`). Case in `PreviewDialog.spec.tsx`

- [X] T036 Fix T001, T002, T018, T022 and T025 (docs drift after QA): the last `v0.2.0` mentions (`dto.ts`, `session.ts`, `contractFixtures.ts`), T001's
  `VITE_API_MODE` text, quickstart step 4, the split CHANGELOG lists, a trailing slash on `VITE_API_BASE_URL`
  (normalized in `createApi.ts`, with a case in `createApi.spec.ts`), separate origins breaking previews as well as
  icons (http-mapping.md mismatch 4), and test-plan §7 (user types and the preview console, resolved; the red
  `5759322` for the reviewer)

- [X] T037 Fix the coverage gaps of T014, T019–T021 and T028 (after QA): app-level HTTP flows for engine and core uploads, a resubmission after a dropped
  connection (same key, US4 scenario 2) and refusals (413, 415; US4 scenario 5) in `App.spec.tsx`; a 415 in
  `uploads.spec.ts`; `users.update({})` in `users.spec.ts`

- [X] T038 Re-run `npm run verify` and `npm run test:coverage` after the QA fixes; refresh `test-plan.md` §4 and §6

### Added after re-QA (PASS WITH ISSUES, 2026-10-02)

- [X] T039 Fix T032: each `File` held one pending key, so a field changed and changed back got a new key (a stored
  upload could be duplicated), and `keys.delete(file)` could delete another concurrent submit's key. Keys are now kept
  per file **and** per fingerprint, and removed only while still their own; a malformed 2xx or a non-`ApiError` keeps
  the key (the upload may be stored). Cases in `uploads.spec.ts`

- [X] T040 Fix spec 001 T028 (with T039): an upload card accepted more presses while its upload was in flight, so one
  submit could send several uploads. Each card in `UploadCards.tsx` now ignores presses while its upload runs and marks
  the button `aria-disabled` (focus kept), as Sign out does. Case in `UploadCards.spec.tsx`

- [X] T041 Fix spec 001 T034 (exposed by the console bridge, T033): the READY pattern matched the bridge's first
  milestone, `[CR-load] script running`, so every game showed Running at once and the watchdog never fired. Running now
  needs `[CR-load] window.load` or any output of the game's own; `script running` and `DOMContentLoaded` don't count,
  and the watchdog ignores them. Documented in `previewLog.ts` and spec.md; cases in `previewLog.spec.ts` and
  `PreviewDialog.spec.tsx`

- [X] T042 Fix spec 001 T035: while the preview had no frame (loading or failed), `PreviewDialog` accepted
  `cr-preview-log` messages from any window. They are now dropped until our own frame exists. Cases in
  `PreviewDialog.spec.tsx`

- [X] T043 Coverage after re-QA: `EntryParts.spec.tsx` (a known value replaces an unknown one; new and known entries
  never offer the unknown option); `PreviewDialog.spec.tsx` (the hung alert goes once Running; close and reopen after
  the watchdog starts clean; closing clears the timer and the message listener; a warn line's style and an info line as
  a log line); `previewLog.spec.ts` (`info` read as `log`)

- [X] T044 Fix T031, T034, T036 and T037 (docs and hygiene after re-QA): FR-011 and the edge case list every page
  change (`EntryParts.tsx`, `PreviewDialog.tsx`, `UploadCards.tsx`); T036 and T037 name the tasks they fix; the
  CHANGELOG gains the user-visible fixes; the `decode.spec.ts` case that read an unknown user type as `null`
  (contradicting T031) and the test-only `orElse` are removed; test-plan §7 notes that reverting `079dfab` alone no
  longer compiles

- [X] T045 Re-run `npm run verify` and `npm run test:coverage` after the re-QA fixes; refresh `test-plan.md` §4 and §6

> Constitution v3.1.0: each task is exactly one commit (`<type>(http-client): <TaskID> <summary>`); a defect in a
> committed task becomes a new task appended here.

---

## Dependencies & Execution Order

- T001 → T002 (setup). T003 → T004 → T005 (foundation).
- T006 → T007 (US1). T008–T014 depend on T004/T005 and are independent of each other; T015 wires them.
- T016 after T015. T017–T021 waited for cl-cms-express-api spec 003; contract v0.3.0 unblocked them:
  T027 → T017 → T018 → T019 → T020 → T021 → T028.
- Polish last: T022 → T023 (v0.2.0 scope) → T029 → T024 → T025.

## Implementation Strategy

MVP = setup, foundation and US1 (sign in against the server). Then the namespaces, the stubs, and polish.
