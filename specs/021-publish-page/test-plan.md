# Test Plan: Basic Publish page (live revision and Publish button)

**Feature**: `specs/021-publish-page/` | **Branch**: `claude/clt-211-publish-page-51d76f` | **Date**: 2026-11-25
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (human review)

> Generated when T002 to T008 were complete (T009); updated by T018 after the independent QA pass and the code review,
> whose findings are T012 to T017.

## 1. Scope

### In scope

- US1: the live revision, its warnings, "Nothing published yet", a running publish, the button for editors only, no
  delivery banner or CMS/PUBLIC labels on the page, the load failure.
- US2: confirm, publish, success with the counts and the CDN note.
- US3: every refusal of the API's contract in plain words, with whether the live content changed (AC3 as amended).
- The `revisions` client over HTTP (`GET /api/revisions/live`, `POST /api/revisions`) and in the mock.

### Out of scope

- What the API does on publish (its spec 032 has its own scenarios), including rejecting bearer and MCP tokens (AC10
  is enforced by the server; the client is tested to send the session cookie only).
- Preview, history, rollback (CLT-222); deleting the old publish code and the banner on other pages (CLT-221).

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (page) | Jest + React Testing Library + user-event + jest-axe, through the real app shell and the mock API | `src/features/publish/components/PublishPage.spec.tsx` |
| Shell | Jest + RTL | `src/app/layout/DeliveryBannerSlot.spec.tsx` |
| Domain logic | Jest (pure functions) | `src/features/publish/model/publishOutcome.spec.ts`, `src/shared/api/revisionErrors.spec.ts` |
| Client | Jest with a fake `fetch` | `src/shared/api/http/revisions.spec.ts`, `src/shared/api/http/createHttpApi.spec.ts` |
| Mock | Jest | `src/shared/api/mock/revisions.spec.ts` |
| App-wide accessibility | jest-axe for each role | `src/app/a11y.spec.tsx` (`/publish` for contributor, user, admin) |
| Static analysis, build, size | `tsc -b`, oxlint, Vite, `scripts/initial-js.mjs` | `npm run verify` |

**Environments**: Node 24.2 (host), jsdom, `TZ=UTC` (automated). Manual: §5.

## 3. Traceability Matrix

`PP` = `PublishPage.spec.tsx`, `PO` = `publishOutcome.spec.ts`, `RE` = `revisionErrors.spec.ts`, `HR` =
`http/revisions.spec.ts`, `MR` = `mock/revisions.spec.ts`, `DB` = `DeliveryBannerSlot.spec.tsx`.

| Ticket AC / story | Acceptance criterion | Spec file → test name | Target | Status |
| --- | --- | --- | --- | --- |
| AC1, US1-1 | Live revision number, when, by whom, counts | PP → "shows the live revision number, when and by whom it was published, and its counts (AC1)"; HR → "reads the live revision and the running publish …, field for field" | `LiveRevision.tsx` | ✅ |
| AC1, US1-2 | "Nothing published yet" | PP → "says "Nothing published yet" when nothing was ever published (AC1, AC9 never published)"; HR → "reads "nothing published" and "nothing running" as null"; MR → "reads "nothing published" …" | `LiveRevision.tsx` | ✅ |
| AC1, AC6, US1-3 | Stored warning and the few-minutes note | PP → "shows a warning stored on the live revision, and that devices may take a few minutes (AC1, AC6)"; PO → "adds the few-minutes note for the CDN purge warning only" | `LiveRevision.tsx`, `publishOutcome.ts` | ✅ |
| AC4, US1-4 | Running publish: who, disabled button, "Check again" | PP → "says who started a running publish and disables Publish; "Check again" reads the status again (AC4, AC9 running)" | `LiveRevision.tsx`, `PublishPage.tsx` | ✅ |
| AC7, US1-5 | Contributor: no button; editors: button | PP → "shows the page without the Publish button to a contributor (AC7, AC9 read-only user)", "shows the Publish button to an editor (user/admin)"; MR → "refuses a contributor (403)" | `PublishPage.tsx` | ✅ |
| AC8, US1-6 | No banner, no CMS/PUBLIC labels | PP → "no longer shows the delivery banner or the CMS/PUBLIC labels (AC8)"; DB → "is not shown on the Publish page … (spec 021, AC8)" | `PublishPage.tsx`, `DeliveryBannerSlot.tsx` | ✅ |
| US1-7 | Load failure and "Try again" | PP → "says when the status could not be loaded, and loads it on "Try again"" | `PublishPage.tsx` | ✅ |
| AC2, US2-1 | Confirm first; cancel sends nothing | PP → "asks to confirm first; cancelling publishes nothing (AC2)" | `PublishPage.tsx` | ✅ |
| AC2, US2-2, US2-3 | Disabled while publishing; "Published revision N: X languages, Y apps."; shown as live | PP → "disables the button while publishing, then says the new revision number and counts and shows it as live (AC2, AC9 success)"; PO → "says the new revision number and its counts"; MR → "publishes the next revision …" | `PublishPage.tsx`, `PublishResult.tsx` | ✅ |
| AC6, US2-4 | CDN warning on success | PP → "says devices may take a few minutes when the CDN cache could not be cleared (AC6)" | `PublishResult.tsx` | ✅ |
| AC10, US2-5 | POST with no body, no Authorization, cookie only | HR → "sends the publish with the session cookie only: no body, no Content-Type, no Authorization (AC10)"; createHttpApi → "revisions.publish sends POST /api/revisions with credentials" | `http/revisions.ts` | ✅ (client side; the server rejects bearer tokens) |
| AC3, US3-1 | Missing files with their apps; "did not change" | PP → "lists the missing files with their apps and says the live content did not change (AC3, AC9 failure with missing files)"; RE → "reads MISSING_FILES with each file …"; HR → "passes a refusal on …" | `PublishResult.tsx` | ✅ |
| AC4, US3-2 | 409 PUBLISH_RUNNING: who and when, then running | PP → "says who started the publish that is running, and then shows it as running (AC4)"; RE, PO, MR, HR (PUBLISH_RUNNING cases) | `PublishResult.tsx`, `PublishPage.tsx` | ✅ |
| AC5, US3-3 | Nothing to publish | PP → "says there is nothing to publish (AC5, AC9 nothing to publish)"; MR → "refuses when no active language has a production app (422 NOTHING_TO_PUBLISH)" | `PublishResult.tsx` | ✅ |
| AC3 amendment, US3-4 | Part-way: N languages updated, publish again, no "did not change" | PP → "says some languages were already updated and asks to publish again when it stopped part-way (AC3 amendment)"; PO → "says some languages were updated and asks to publish again when liveChanged is true" | `publishOutcome.ts` | ✅ |
| US3-5 | 503 without writes: try again, did not change | PP → "asks to try again when the server restarted …"; PO → "asks to try again for a write failure that changed nothing, storage and a restart" | `publishOutcome.ts` | ✅ |
| US3-6 | V2_INVALID_FILE generic with revision | PO → "shows a generic message with the revision for V2_INVALID_FILE"; RE → "reads NOTHING_TO_PUBLISH and V2_INVALID_FILE with their revision" | `publishOutcome.ts` | ✅ (model; the page renders any view the same way) |
| US3-7 | PUBLISH_TAKEN_OVER with or without writes | PO → "treats a taken-over publish that wrote files as changed, and one that wrote nothing as unchanged"; RE → "reads PUBLISH_TAKEN_OVER …" | `publishOutcome.ts` | ✅ (model) |
| US3-5 to US3-7 (page) | The other codes rendered on the page | PP → "shows %s in plain words, what to do, and that the live content did not change (US3, T017)" (V2_INVALID_FILE, STORAGE_UNAVAILABLE, PUBLISH_WRITE_FAILED without writes, PUBLISH_TAKEN_OVER without writes), "says how many languages a taken-over publish already updated, without "did not change" (D1, T017)" | `PublishResult.tsx` | ✅ |
| US3-8 | 4xx refusal without a known code: server message, did not change | PP → "shows the server's message for another refusal, such as a role the API refuses (403)"; RE → "reads an unknown code or a plain refusal as "other" …" | `publishOutcome.ts` | ✅ |
| US3-9 | No answer, 5xx without a known code, unreadable 2xx: unknown, status read again | PP → "says the outcome is unknown when the request got no answer, and reads the status again (D2)", "says the outcome is unknown for a gateway timeout, not that the live content did not change (D2, T012)"; RE → "reads a request that got no answer as "no-answer"", "reads a success it could not decode as "unknown" …", "reads a 5xx without one of the contract's publish codes as "unknown" …"; PO → the two "unknown" cases | `revisionErrors.ts`, `PublishPage.tsx` | ✅ |
| D4 | Status read again after any refusal and after a success; a late older read can't undo a publish | PP → "reads the live status again after any refusal (D4, T017)", "keeps a newer publish when a status read from before it answers late (D4, T014)" | `PublishPage.tsx` | ✅ |
| AC9 | Component tests for the six named cases | PP cases tagged "AC9 …" above (never published, success, missing files, running, nothing to publish, read-only user) plus the part-way case | — | ✅ |
| FR-019 | axe on page, confirm dialog, success, failure | PP → the three "has no accessibility violations …" cases; `a11y.spec.tsx` → `/publish` for each role | — | ✅ |
| FR-019 (T013) | Focus kept on the busy Publish button; success announced in a mounted status region; focus to the heading after "Check again" | PP → the success case ("The busy button keeps keyboard focus", "Announced: … status region that was already on the page") and the running case ("focus moves to the card's heading") | `PublishPage.tsx` | ✅ |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| Live revision with `summary: null` | HR → "keeps a stored warning and a missing summary"; PO → "Published revision 4." without counts | ✅ |
| Malformed refusal details | RE → "falls back on malformed or missing details instead of throwing" | ✅ |
| Missing file without app or language | RE → "… keeping a file that lacks its app or language" | ✅ |
| `liveChanged` on an unexpected code | RE → "reads liveChanged on any code that sends it"; PO → "treats liveChanged on any other code as changed" | ✅ |
| Revision numbers jump (failed attempts take numbers) | MR → "answers the next publish with a set refusal once, recording it as a failed revision" | ✅ |
| Double click while publishing | PP → the button is `aria-disabled` while publishing (US2 success case); clicking a busy button opens no dialog (running case); in-flight guard (T013) | ✅ |
| A shared pack listed once per app (duplicate paths) | PP → "lists a shared pack once per app that misses it, each row its own (T015)" | ✅ |
| Mock numbering on refusals that create no revision | MR → "records no revision for a refusal the contract says creates none …", "records a failed revision for PUBLISH_TAKEN_OVER, a 422 and a 503 (T016)" | ✅ |

## 5. Manual & Exploratory Checklist

- [ ] Keyboard only: Tab to Publish, Enter, the dialog's Cancel has focus first, Publish confirms; "Check again" and
      "Try again" reachable.
- [ ] Screen reader: the success is announced as a status, a failure as an alert (NVDA or VoiceOver).
- [ ] Contrast of the running notice (status blue tones) and the warning lines (status amber) in light and dark.
- [ ] Responsive at 360, 768 and 1280 px: the Publish button wraps under the card title.
- [ ] Against the API on the test environment: publish once as an editor; the request is `POST /api/revisions` with no
      body; the live revision changes. (CDN warning not reproducible until CLT-216.)

## 6. Results

### Latest `npm run verify` (T017's tree, `CI=true` so Jest uses 2 workers; the host was shared with two API test runs)

| Gate | Result | Notes |
| --- | --- | --- |
| lint | ✅ | oxlint, 0 errors |
| typecheck | ✅ | `tsc -b` |
| test | ✅ 4770/4770 tests, 228 suites | |
| build | ✅ | |
| size | ✅ 137.86 kB gzip initial JS (budget 150 kB) | chunk graph: no cycles, lazy chunks only loaded lazily |

### QA pass and code review (2026-11-25)

- **Independent QA** (an agent that did not write the code): PASS on T001 to T011, every AC with an asserting test,
  `CI=true npm run verify` green (4756 tests, 137.85 kB). Minor findings: page-level tests missing for four refusal
  codes (fixed by T017); two remarks needing no change.
- **Code review** (a second agent): no high-severity findings. Fixed: unknown outcome for an unreadable 2xx or a 5xx
  without a publish code (T012), focus and announcement (T013), a late status read undoing a publish (T014), list keys
  (T015), mock numbering (T016), test gaps (T017). Not a defect: a 401 during publish shows no page alert, since the
  sign-in page replaces the signed-in shell (checked in a test run, T012).
- **QA re-check of T012 to T017**: PASS; each fix has a test that fails without it (T017 is tests only). Remaining
  minor: the unreadable-2xx path is covered by the reader's unit test, not by a page test (same mapping and rendering
  as the 504 page case).

Without `CI=true`, two runs timed out on unrelated heavy tests (`DocumentForm.spec.tsx` 600 levels, `ContentFormPage`
1.7 MB, `SchemaBuilderPage` scenario 11) while the machine's load average was 13 to 14; each passes alone.

### Coverage (`CI=true npx jest --coverage`, 2026-11-25, T009's tree; not re-run after T012 to T017, which added tests)

| Scope | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| `PublishPage.tsx` | 100% | 100% | 100% | 100% |
| `LiveRevision.tsx` | 100% | 78.57% | 100% | 100% |
| `PublishResult.tsx` | 81.81% | 94.73% | 100% | 81.81% |
| `publishOutcome.ts` | 90.24% | 90.47% | 100% | 89.18% |
| `revisionErrors.ts` | 97.36% | 94.28% | 100% | 100% |
| `http/revisions.ts` | 100% | 100% | 100% | 100% |
| `mock/revisions.ts` | 100% | 81.81% | 100% | 100% |
| `DeliveryBannerSlot.tsx` | 100% | 100% | 100% | 100% |
| All files | 90.6% | 82.55% | 92.15% | 92.61% |

Uncovered lines are the exhaustive `never` defaults of the switches.

## 7. Known Gaps & Risks

- **For Miguel**: D1 treats a `PUBLISH_TAKEN_OVER` with written files as "changed" (the contract gives it no
  `liveChanged`); D2 says the outcome is unknown when the POST gets no answer, a 5xx without a publish code (a gateway
  timeout) or a 2xx it can't read, narrowing the hand-off's "for any other error, AC3 stands". Both follow the
  contract's intent; please confirm.
- The CDN warning path is tested against the mock only; the API's purger is a no-op until CLT-216.
- The old delivery status still loads in the signed-in shell (other pages' banner) until CLT-221.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | Claude (for george) | 2026-11-25 | Ready |
| QA | independent agent | 2026-11-25 | Pass (T001 to T017) |
| Reviewer | | | |
