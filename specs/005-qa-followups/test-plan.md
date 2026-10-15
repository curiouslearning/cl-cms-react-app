# Test Plan: QA Follow-ups

**Feature**: `specs/005-qa-followups/` | **Branch**: `005-qa-followups` | **Date**: 2026-10-06
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for QA (after the second browser run's fixes T007–T009)

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1 (D-1): where the next person lands after signing in.
- US2 (D-2): table times in local time with a full-time tooltip.
- US3: request ids on every error message that has one.
- US4: a plain-language outage screen.
- US5: a visible upload busy state.

### Out of scope

- Byte-level upload progress (`fetch` reports none).
- The other observations of the first QA run (banner wording, demote dialogs, self-protection), not requested.

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| App flows | Jest + RTL + user-event, `renderApp` (mock) and `renderHttpApp` (HTTP client + fake server) | `src/app/signInLanding.spec.tsx`, `src/app/App.spec.tsx` |
| Components | Jest + RTL | `ServerUnavailable.spec`, `UploadCards.spec`, `local-time.spec`, page specs |
| Domain logic | Jest | `outage.spec`, `format.spec`, `guards.spec` |
| HTTP contract | `fakeFetch` | `transport.spec` |
| Gates | `npm run verify` (lint, typecheck, test, build, size) | |

**Environments**: Node 22.23, jsdom; Jest runs with `TZ=UTC` (set in `jest.config.js`); other zones are passed to the
formatters explicitly.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | 1. Sign-out on `/users`, user signs in → `/languages` | `signInLanding.spec` → "starts the next person on the default page after a deliberate sign-out (QA D-1)" | `guards.tsx`, `SessionProvider.tsx` | ✅ (failed before the fix) |
| US1 | 2. Expiry, same person → back to the page | `signInLanding.spec` → "returns the same person to their page after their session expired" | same | ✅ |
| US1 | 3. Expiry, someone else → `/languages` | `signInLanding.spec` → "starts someone else on the default page after another person’s session expired" | same | ✅ (failed before the fix) |
| US1 | 3 (race). Several requests answer 401 together (User Management 2, Upload 3) | `signInLanding.spec` → "keeps the expired person through the concurrent 401s of %s: the same person returns", "…: someone else starts afresh" | `SessionProvider.tsx` (T007) | ✅ (failed before T007) |
| US1 | 4. Bookmark while signed out → that page | `signInLanding.spec` → "still opens a bookmarked address after signing in (spec 001)"; `guards.spec` → "sends signed-out people to sign in, remembering where they were going" | same | ✅ |
| US2 | Full time reachable by keyboard and screen reader | `local-time.spec` → "gives keyboard and screen-reader users the full local time and zone, not only mouse users" | `local-time.tsx` (T008) | ✅ |
| US2 | 1–2. Local time, full time and zone as tooltip | `format.spec` → "shows date and minutes in local time…" (UTC+8, UTC−4, a date change), "gives the full local date and time with the time zone"; `local-time.spec`; `TokensPage.spec` (Created), `ManifestListPage.spec` (Last edited) | `format.ts`, `local-time.tsx` | ✅ |
| US3 | 1. 4xx with id → "(request id)" | `transport.spec` → "adds the request id to every error answer that has one, refusals included"; `App.spec` → "ends a refusal toast with the request id…" | `transport.ts` | ✅ (failed before the fix) |
| US3 | 2–3. 5xx/429/unexpected unchanged; no header → no id | `transport.spec` → rate-limit and server-error cases, "shows no request id when the answer has none" | `transport.ts` | ✅ |
| US4 | 1–4. Plain reason, detail in small print | `outage.spec` (all four reasons); `ServerUnavailable.spec` → "explains that the server cannot be reached, with a plain reason as an alert and the detail below"; `App.spec` → "explains a gateway error in plain words…", "shows the unavailable message when the server answers with an error at start-up" | `outage.ts`, `ServerUnavailable.tsx` | ✅ |
| US4 | No repeated text; 429 and 403 explained | `outage.spec` (rate-limited, refused); `ServerUnavailable.spec` → "says each thing once when the server did not answer" | `outage.ts`, `ServerUnavailable.tsx` (T009) | ✅ |
| US1 | A late 401 from the previous session | `signInLanding.spec` → "keeps the next person signed in when a request from the previous session fails late with a 401 (T012)" | `sessionGuard.ts`, `ApiProvider.tsx`, `SessionProvider.tsx` (T012) | ✅ (failed before T012) |
| US2 | The time is read once; the tooltip isn't clipped | `local-time.spec` → "is named by the visible time once, and described by the full time once", "shows the full time in a tooltip on keyboard focus, outside the scrolling table…" | `local-time.tsx` (T011) | ✅ |
| US4 | A heading that fits each reason | `ServerUnavailable.spec` → "titles a %s outage …" (six reasons) | `outage.ts`, `ServerUnavailable.tsx` (T013) | ✅ |
| US5 | 1–2. Spinner and "Uploading…", name, focus and `aria-disabled` kept | `UploadCards.spec` → "ignores presses while an upload is in flight, keeping focus on the button" | `UploadCards.tsx` | ✅ |
| FR-007 | Size gate | `npm run size`: 133.40 kB (Vite) | start-up graph | ✅ |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Unparseable timestamp | `format.spec`, `local-time.spec` (shown as is, no tooltip) | ✅ |
| 401 still ends the session without a toast | `App.spec` → "returns to sign-in with the expired notice when the server says the session ended" | ✅ |
| No-answer outage keeps its sentence, without a duplicate detail line | `App.spec` → "shows the unavailable message, not sign-in…" | ✅ |
| Expired session ending through a sign-out attempt | `AppLayout.spec` → "returns to sign-in with the expired notice…" | ✅ |

## 5. Manual & Exploratory Checklist

- [ ] Repeat the first browser run's D-1 steps (admin on User Management → sign out → sign in as user)
- [ ] In a non-UTC zone, compare token Created and manifest Last edited with the banner; hover shows the zone
- [ ] Refuse a slug reservation over HTTP: the toast ends with the request id
- [ ] Stop the API: the outage screen reads plainly, "Details: HTTP 502 …" below
- [ ] Upload a large file: spinner and "Uploading…" while it runs; screen reader announces it

## 6. Results

| Gate | Result | Notes |
| ---- | ------ | ----- |
| lint | ✅ | oxlint, 0 errors, 0 warnings |
| typecheck | ✅ | `tsc -b` |
| test | ✅ 1460/1460 | 90 files (with spec 004's fixes T045–T059) |
| build | ✅ | |
| size | ✅ | chunk graph sound (47 chunks); 134.45 kB initial JS as the gate prints it, measured on a clean checkout (no `.env.local`; 134.47 with a `.env.local` in HTTP mode, whose `VITE_*` values end up in the entry); budget 150 kB |
| production check | ✅ | `npm run smoke:prod` in Edge: sign-in, shell, Languages, prefetch hints, no errors |

Coverage after T016 (with spec 004's T045–T059): 94.80% statements, 86.79% branches, 96.53% functions, 96.81%
lines. `features/auth` 94.8 / 93.2 / 100 / 96.6; `shared/lib` 100 / 93.3 / 100 / 100.

Chunks touched (gzip, Vite): entry 10.45 (was 9.86: the session reasons and outage text), upload 3.69 (3.63), tokens
3.29, manifests 6.78.

## 7. Known Gaps & Risks

- The mock API sends no request ids, so ids show only over HTTP; covered by the HTTP specs.
- Changing a spec 003 rule (request ids for 4xx) is recorded in `specs/003-http-client/contracts/http-mapping.md`.
- The table times' tooltip adds a 13.90 kB lazy chunk (MUI Tooltip and Popper): prefetched while the browser is idle
  after sign-in, run only on the MCP tokens and Manifests pages.
- **Process notes for the reviewer**
  - T001 can't be reverted on its own: T004 changed the same session state and provider, so `git revert` of T001
    conflicts. Revert T004 (and T007, T009 on top) first, or revert them together.
  - The second browser run found a D-1 race (T007): the first fix handled one 401, not several at once.
  - Spec 004's fixes T045–T059 were committed on this branch (004's history is included here), as agreed.
  - T014's CHANGELOG lines (the final-round fixes of this spec) landed in spec 004's T058 commit, which edited the
    same CHANGELOG section; T014's commit holds only this spec's test plan and tasks.
  - Size figures before T017 were measured with a `.env.local` in HTTP mode (about 0.02 kB more); from T017 they are
    from a clean checkout.

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | cms-app-dev agent | 2026-10-06 | Ready for QA |
| QA | | | |
| Reviewer | | | |
