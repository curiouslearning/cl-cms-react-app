# Test Plan: HTTP Client for the CMS API

**Feature**: `specs/003-http-client/` | **Branch**: `003-http-client` (stacked on `002-resilience`) | **Date**: 2026-10-02
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` were complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: sign-in against the API (role picker for mock sign-in, Google redirect placeholder), sign-out, the unreachable
  screen in HTTP mode.
- US2: every `CmsApi` operation over HTTP against contract v0.3.0, the error mapping, response validation, the
  manifest public URL.
- US3: settings (`.env.example`, `env.README.md`, typed `ImportMetaEnv`) and the dev/preview proxy.
- US4: multipart uploads with idempotency keys, icons, sandboxed previews, rate-limit and in-progress messages,
  request ids.

### Out of scope

- **A running `cl-cms-express-api`.** Every automated check runs against a recording fake `fetch`
  (`src/test/fakeFetch.ts`) answering with contract-shaped JSON (`src/test/contractFixtures.ts`). The end-to-end pass
  against the real API is the human's second pass (§5).
- **Google sign-in**: the contract has no endpoint yet (F-LATER-1).
- **Request timeouts, automatic retries, caching** (spec Assumptions).

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| Contract (per namespace) | Jest + `fakeFetch` | `src/shared/api/http/*.spec.ts` (beside target) |
| Member coverage | table of all 44 `CmsApi` members | `src/shared/api/http/createHttpApi.spec.ts` |
| Decoders | Jest (pure) | `src/shared/api/http/decode.spec.ts`, `dto.spec.ts` |
| App flows in HTTP mode | `renderHttpApp()` (whole app + fake server) | `src/app/App.spec.tsx` → "Against the CMS API over HTTP" |
| Preview log | `PreviewDialog.spec.tsx` with opaque-origin messages | `src/features/preview/components/` |
| Settings typing | `ApiEnv` from `ImportMetaEnv` | `src/shared/api/createApi.spec.ts`, `tsc -b` |
| Dev proxy | manual smoke test (a stub server on port 3999, `CMS_API_PROXY_TARGET`) | T001; `vite.config.ts` is outside Jest's root |
| Static analysis, build | `tsc -b`, oxlint, Vite | `npm run verify` |

**Environments**: Node 22.23, jsdom (automated). The proxy was checked once with `vite` and a Node stub server.

## 3. Traceability Matrix

Spec file paths are relative to `src/`. Every scenario passes.

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | 1 Mock sign-in server, signed out → role picker | `app/App.spec.tsx` → "offers the role picker when the server uses mock sign-in, signs in on the server and opens the section"; `shared/api/http/session.spec.ts` → "offers the role picker once the server reports mock sign-in, signing in with POST /api/session" | `http/session.ts` | ✅ |
| US1 | 2 Choose a role → signed in on the server, requested section | same App test; `session.spec.ts` → "shows the server message when mock sign-in is refused" | `http/session.ts` | ✅ |
| US1 | 3 Sign out ends the server session | `app/App.spec.tsx` → "signs out on the server and returns to the sign-in screen"; `session.spec.ts` → "signs out with DELETE /api/session" | `http/session.ts` | ✅ |
| US1 | 4 Server unreachable → "Can't reach the CMS server" | `app/App.spec.tsx` → "shows Can't reach the CMS server when the API does not answer"; `transport.spec.ts` → "reports a request that got no answer as a NetworkError, keeping the cause" | `http/transport.ts` | ✅ |
| US1 | 5 Google server → "Sign in with Google", no picker | `app/App.spec.tsx` → "offers Sign in with Google, and no role picker, when the server uses Google"; `session.spec.ts` → "offers the Google redirect for a Google server (placeholder address until the contract defines it)", "reports configured when the server uses Google sign-in" | `http/session.ts` | ✅ (placeholder URL) |
| US2 | 1 Each operation sends the contract's request and returns `CmsApi` shapes | `http/createHttpApi.spec.ts` → "covers all 44 CmsApi members: 41 requests and 3 synchronous ones, with no stubs", "%s sends %s with credentials" (41 cases), "serves the synchronous members without a request"; every namespace spec (`languages`, `content`, `slugs`, `manifests`, `publish`, `tokens`, `users`, `uploads`, `session`); `dto.spec.ts`; `app/App.spec.tsx` → "shows every supported section with the server data" | `http/*.ts` | ✅ |
| US2 | 2 Server error → its message shown | `transport.spec.ts` → "uses the message of the error envelope, and the status, for other failures", "falls back to HTTP <status> for %s"; `app/App.spec.tsx` → "shows the server message when an action fails" | `http/transport.ts` | ✅ |
| US2 | 3 Session ended → sign-in with the notice | `transport.spec.ts` → "reports a 401 as SessionExpiredError"; `app/App.spec.tsx` → "returns to sign-in with the expired notice when the server says the session ended" | `http/transport.ts` | ✅ |
| US2 | 4 Wrong-shaped answer → "unexpected answer" error, no crash | `transport.spec.ts` → "reports a success answer that is not JSON as an unexpected answer", "reports a success answer of the wrong shape as an unexpected answer, naming the field"; `languages.spec.ts` → "reports a list of the wrong shape as an unexpected answer"; `dto.spec.ts` → "rejects %s"; `app/App.spec.tsx` → "shows an unexpected-answer error in the section when the server sends the wrong shape" | `http/transport.ts`, `http/dto.ts` | ✅ |
| US2 | 5 Manifest public address = the server's | `manifests.spec.ts` → "lists summaries from GET /api/manifests and remembers their public URLs", "reads one manifest with GET /api/manifests/{id}, split into manifest and resolved", "falls back to the contract formula for an unseen manifest, once the PUBLIC base URL is known"; `app/App.spec.tsx` → "shows every supported section with the server data" | `http/manifests.ts`, `http/memory.ts` | ✅ |
| US3 | 1 Example file lists every setting with purpose/required/default/example and the public warning | Review of `.env.example` (no automated check: a documentation artifact) | `.env.example` | ✅ (review) |
| US3 | 2 Guide covers local-server mode (address, proxy, settings) | Review of `env.README.md` §2; quickstart steps 1–3 | `env.README.md` | ✅ (review) |
| US3 | 3 Dev server forwards `/api` and `/health` to the configured server | Manual smoke test in T001 (`CMS_API_PROXY_TARGET=http://localhost:3999`: `/health` and `/api/me?x=1` reached the stub, path and query intact) | `vite.config.ts` | ✅ (manual) |
| US4 | 1 Upload engine / core / language pack → stored version reported | `uploads.spec.ts` → "uploads a first engine version as multipart, with its settings and an idempotency key", "sends no engine settings for a new version without them", "uploads a core as multipart with its book slug and title", "uploads a language pack with its icon, and no book slug for a two-tier engine", "sends the book slug for a core-level engine, and no icon when there is none"; `app/App.spec.tsx` → "uploads a language pack with its icon to the server" | `http/uploads.ts` | ✅ |
| US4 | 2 Resubmitting after a lost answer isn't stored twice | `uploads.spec.ts` → "reuses the key when the same file is resubmitted after no answer, so the server replays it (US4 scenario 2)", "keeps the key after %s", "gives different files different keys" | `http/uploads.ts` | ✅ |
| US4 | 3 Icon loaded from the server | `content.spec.ts` → "gives the icon address of an item, under the API base URL (US4 scenario 3)"; `app/App.spec.tsx` → "shows the pack icon from the server and plays its preview from the address the server gives" | `http/content.ts` | ✅ (address; image loading itself is manual) |
| US4 | 4 Preview loads from the server's address; console works | `content.spec.ts` → "creates a preview with POST /api/content-items/{id}/previews and checks its entry without the cookie", "makes a new preview each time, so an expired one is replaced by reopening", "reports an entry that fails its check, with the server message", "reports an entry that does not answer as a NetworkError", "passes a refused preview on (not a language pack)"; `features/preview/components/PreviewDialog.spec.tsx` → "accepts messages from its sandboxed frame by source, whatever the origin, and ignores other windows"; `app/App.spec.tsx` → same as US4-3 | `http/content.ts`, `PreviewDialog.tsx` (unchanged) | ✅ |
| US4 | 5 Refusals (too large, wrong type, in progress, too many) → message, with when to retry | `uploads.spec.ts` → "starts a new key after a definite answer: success, or a refusal such as a file too large (US4 scenario 5)", "says when to try again while the same upload is still in progress (US4 scenario 5)"; `transport.spec.ts` → "says when to try again after a rate limit, with the request id, and does not retry", "falls back to a plain rate-limit message without an envelope", "says when to try again for an upload still in progress (409 + Retry-After), without the request id", "ignores a Retry-After that is not a number of seconds" | `http/transport.ts`, `http/uploads.ts` | ✅ |

Requirements without a scenario of their own:

| Requirement | Covered by | Status |
| ----------- | ---------- | ------ |
| FR-002 Cookie on every request | `transport.spec.ts` → "sends JSON with credentials and decodes the answer"; `createHttpApi.spec.ts` → "%s sends %s with credentials"; `app/App.spec.tsx` (every call `credentials: 'include'`) | ✅ |
| FR-004 `/api/me` 401 → signed out | `session.spec.ts` → "treats an unexpected 401 from /api/me as signed out, not as an expired session" | ✅ |
| FR-009 Typed settings, no secrets | `src/vite-env.d.ts` + `tsc -b`; `createApi.spec.ts` (typed `ApiEnv`); `.env.example` header | ✅ |
| FR-011 No page changes | `git diff 002-resilience..003-http-client -- src/features src/app/layout src/app/pages src/app/routes.tsx` touches only `*.spec.tsx` files and the test helper `src/app/test/renderApp.tsx` | ✅ |
| FR-012 Request ids on server errors / 429 / unexpected answers, none on validation errors | `transport.spec.ts` → "adds the request id to server errors and unexpected answers, not to validation errors"; `errors.spec.ts` → "keeps the request id of a failure when the server sent one" | ✅ |
| SC-001 44 of 44 operations checked | `createHttpApi.spec.ts` member table + the namespace specs | ✅ |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| 204 / 202 without a body | `transport.spec.ts` → "accepts an answer without a body when none is needed (204, 202)" | ✅ |
| Error without the envelope (HTML, empty) | `transport.spec.ts` → "falls back to HTTP <status> for %s" | ✅ |
| Body fails while being read | `transport.spec.ts` → "reports a body that fails while being read as a NetworkError" | ✅ |
| Unknown free-text user type | `dto.spec.ts` → "reads an unknown free-text user type in a manifest entry as none" | ✅ |
| Unknown role / orientation | `dto.spec.ts` → "normalizes unknown roles and orientations as spec 001 does" | ✅ |
| Special characters in paths (email, slash) | `users.spec.ts` → "changes only what the patch names, with PATCH /api/users/{email}"; `content.spec.ts` → "encodes path segments" | ✅ |
| Repeated publish while one runs | `publish.spec.ts` → "requests a publish with POST /api/publishing/publish-requests (202), also while one is running" | ✅ |
| Unknown `userType` survives a save (T031) | `app/App.spec.tsx` → "shows an unknown user type as such and sends it back unchanged when the manifest is saved"; `dto.spec.ts` → "keeps an unknown free-text user type in a manifest entry as it is, so saving does not erase it" | ✅ |
| 409 without `Retry-After` does not keep the key; the key follows the fields (T032) | `uploads.spec.ts` → "starts a new key after a 409 without Retry-After (%s), instead of getting stuck", "starts a new key when %s changes for the same file after an uncertain failure", "starts a new key when %s changes", "reuses the key for the same file, fields and icon" | ✅ |
| Watchdog keeps the frame; late output still arrives (T033) | `PreviewDialog.spec.tsx` → "keeps the game frame after the watchdog fires, so a slow game can still boot and be watched (T033)", "reads every level the console bridge sends (log, info, warn, error), as in the POC" | ✅ |
| Missing or mistyped enum fields are malformed answers (T034) | `dto.spec.ts` → "rejects %s instead of guessing a default (FR-006)"; `decode.spec.ts` → "normalizes unknown strings only: a missing value or another type is a malformed answer (FR-006)" | ✅ |
| Preview iframe sandbox (T035) | `PreviewDialog.spec.tsx` → "sandboxes the game frame like the API CSP, keeping the POC permissions (T035)" | ✅ |
| Trailing slash on `VITE_API_BASE_URL` (T036) | `createApi.spec.ts` → "drops a trailing slash from VITE_API_BASE_URL (%s), so paths never start with //" | ✅ |
| Engine and core uploads, resubmission, 413/415 in the app (T037) | `app/App.spec.tsx` → "uploads a new engine version to the server (US4 scenario 1)", "uploads core content to the server (US4 scenario 1)", "resubmits with the same key after the connection dropped, so the server can replay it (US4 scenario 2)", "shows the refusal of an upload that is %s (US4 scenario 5)"; `uploads.spec.ts` → "passes a 415 refusal on with its message and starts a new key next time"; `users.spec.ts` → "sends an empty PATCH for an empty patch" | ✅ |
| Bridge milestones: `script running` / `DOMContentLoaded` stay Booting and the watchdog fires; `window.load` or game output → Running (T041, a deliberate improvement over the POC) | `previewLog.spec.ts` → "stays Booting on %s, which only means the page is parsing, so the watchdog still fires", "switches to Running on [CR-load] window.load, when the game and its resources have loaded", "switches to Running on any output from the game itself", "does not count its own [CR-preview] boot line as game output"; `PreviewDialog.spec.tsx` → "reports a hung game when the bridge only says the script is running (T041)" | ✅ |
| One key per file and fingerprint; concurrent submits; malformed 2xx and non-ApiErrors keep the key (T039) | `uploads.spec.ts` → "reuses the first key when a field is changed and then changed back", "gives a removed icon and a replaced icon each their own key", "does not let one finished upload delete the key of another one still pending for the same file", "keeps the key after a 2xx whose body is malformed: the server may have stored the upload", "keeps the key after an error that is not an ApiError at all" | ✅ |
| One upload at a time per card (T040) | `UploadCards.spec.tsx` → "ignores presses while an upload is in flight, keeping focus on the button" | ✅ |
| No frame, no messages (T042) | `PreviewDialog.spec.tsx` → "drops console messages %s, when there is no game frame (T042)" | ✅ |
| Opaque-origin preview messages; foreign windows ignored | `PreviewDialog.spec.tsx` → "accepts messages from its sandboxed frame by source, whatever the origin, and ignores other windows" | ✅ |

## 5. Manual & Exploratory Checklist (second pass, against a running cl-cms-express-api)

- [ ] Quickstart end to end (`specs/003-http-client/quickstart.md`) with `cl-cms-express-api` on `004-production-hardening`:
  sign in as each role, every section, sign out
- [ ] Uploads of all three kinds; a deliberately interrupted upload (stop the API mid-upload) resubmitted → the API
  answers 200 with `deduped: true` (check in its log) and no second version appears
- [ ] Icons load in Inventory (cookie sent through the proxy); the play glyph when a pack has no icon
- [ ] Preview plays; its console shows the game's messages. If it stays empty and the watchdog fires, the API's entry
  HTML lacks the log bridge (mismatch 12)
- [ ] Preview kept open for 30+ minutes, then closed and reopened: plays again
- [ ] Trigger the auth rate limit (11 sign-ins in a minute): the message says when to try again and nothing retries
- [ ] A 5xx (stop the API's object store or force an error): the toast ends with `(request <id>)`, matching the API log
- [ ] `npm run build && npm run preview` against the API (preview proxy)

## 6. Results

### Latest `npm run verify` (T045, after the re-QA fixes T039–T044)

| Gate | Result | Notes |
| ---- | ------ | ----- |
| lint | ✅ | oxlint, 0 warnings (also with `--deny-warnings`) |
| typecheck | ✅ | `tsc -b`, strict, tests included |
| test | ✅ 561/561 tests in 61 spec files | about 16–20 s |
| build | ✅ entry chunk 143.3 kB gzip (budget 150 kB; 140.2 kB at the end of 002) | the HTTP client is in the entry chunk |

Earlier records: T023 (v0.2.0 scope) 483 tests in 59 files, entry 142.6 kB gzip; T029 (v0.3.0, before QA) 512 tests,
coverage 94.41 / 86.67 / 96.58 / 96.40%; T038 (after the first QA fixes) 541 tests, 94.43 / 86.69 / 96.60 / 96.46%.

### Coverage (`npm run test:coverage`, T045)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| `src/shared/api/` (incl. `http/`) | 95.3% | 86.0% | 98.1% | 97.7% |
| — `http/` modules | 100% except: `content.ts` 92.6 / 66.7 / 92.9 / 96.0; `uploads.ts` 100 / 93.9 / 100 / 100; `createHttpApi.ts` 80 / 100 / 50 / 100 | | | |
| `src/app/` | 97.7% | 97.6% | 100.0% | 97.0% |
| `src/features/*` | unchanged from 002 except `preview` 93.5 / 93.3 / 100 / 94.7, `manifests` 92.2 / 87.7 / 92.1 / 95.0, `upload` 95.2 / 90.3 / 94.3 / 99.0 | | | |
| **Total** | 94.61% | 87.04% | 96.62% | 96.56% |

`content.ts`'s branch gap is the fallback text of a failed preview entry (a non-JSON or empty body).
`createHttpApi.ts`'s gap is the default browser `fetch`, which tests replace.

## 7. Known Gaps & Risks

- **Not yet run against the real API** (§5). The fake server answers from the contract, so drift between the contract
  and the API's actual behavior would only show in the second pass.
- **13 contract mismatches** are listed in [contracts/http-mapping.md](./contracts/http-mapping.md). The notable ones:
  - no Google sign-in endpoint (placeholder `/api/session/google`);
  - icons need same-origin cookies, so they would break with separate origins (M1);
  - `autoAddedTo` and `deduped` aren't surfaced;
  - preview expiry isn't visible, and the preview console depends on the API's entry HTML injecting the log bridge;
  - free-text user types: the first pass read unknown values as `null`, so any manifest save erased them. Resolved
    by T031 (kept, shown as "(unknown: <value>)", sent back unchanged).
  - the preview console: the dialog depends on the API's entry HTML posting `cr-preview-log` messages, and the first
    pass removed the frame when the watchdog fired. Resolved by T033 (the frame stays) and the backend's console
    bridge (in progress on the API side).
- **The contract was read from a branch** (`004-production-hardening`, `6317388`); if the API changes it before
  merging, this client needs a follow-up.
- **The idempotency key lives in memory, per `File` object and fields** (T032): a page reload, or picking the same
  file again from disk (a new `File` object), starts a new key.
- **For the PR reviewer: commit `5759322` (T007) is red.** It was committed while `SignInPage.spec.tsx` still failed,
  because its verify ran alongside the commit instead of before it. `86972d3` (T026) fixed it; history is not rewritten
  (constitution v3.1.0). Every other commit was verified green before it was made.
- **For the PR reviewer: reverting `079dfab` (T031) on its own no longer compiles.** T034 (`8d85c88`) removed `orElse`
  from `dto.ts`'s import (and T044 removed `orElse` itself), while reverting T031 would bring back a use of it. Revert
  T044 and T034 with it, or revert newest first. History is not rewritten.

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | Claude (agent) for Miguel Felipe G Calo | 2026-10-02 | Ready for review |
| Reviewer | | | |
