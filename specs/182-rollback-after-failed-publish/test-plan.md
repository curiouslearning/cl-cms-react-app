# Test Plan: Offer the rollback to the live revision after a later attempt

**Feature**: `specs/182-rollback-after-failed-publish/` | **Branch**: `182-rollback-after-failed-publish` | **Date**: 2026-12-29
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

## 1. Scope

### In scope

- "Roll back to this" on the live revision, its reason and its confirmation, once a later attempt exists (US1).
- The sample data's rule for that rollback (US2).

### Out of scope

- The API's rule and what a rollback writes: the API's half of Git Issue #182 tests them.

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behaviour (page) | Jest + React Testing Library + user-event | `src/features/publish/components/PublishHistory.spec.tsx` |
| Wording and the rule | Jest | `src/features/publish/model/rollbackOutcome.spec.ts` |
| Sample data | Jest | `src/shared/api/mock/revisions.spec.ts` |
| Static analysis, build, size | `npm run verify` | whole repository |
| Exploratory | Headless Chromium-based browser (Brave) on the dev server with sample data | section 5 |

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| --- | --- | --- | --- | --- |
| US1 | AC1 button and reason on the live revision | `PublishHistory.spec.tsx` → "offers the live revision after a failed attempt, says why, and puts it back (Git Issue 182)" | `PublishPage.tsx` | Pass |
| US1 | AC2 confirmation, rolled back as revision 5 | the same test; words in `rollbackOutcome.spec.ts` → "says why in the confirmation for the live revision only" | `PublishPage.tsx`, `rollbackOutcome.ts` | Pass |
| US1 | AC3 appears after a failed publish, no reload | `PublishHistory.spec.tsx` → "offers the live revision as soon as a publish fails on this page (Git Issue 182)" | `PublishPage.tsx` | Pass |
| US1 | AC4 not offered when the live revision is the newest | the same test, before the publish; `rollbackOutcome.spec.ts` → "finds none when the live revision is the newest, when nothing is live or when the history is empty" | `rollbackOutcome.ts` | Pass |
| US1 | AC5 nothing for a contributor | `PublishHistory.spec.tsx` → "shows a contributor neither the button nor the reason after a failed attempt (Git Issue 182)" | `PublishPage.tsx` | Pass |
| US2 | AC1 to AC3 accepted, refused as live, refused as running | `revisions.spec.ts`, its three Git Issue 182 cases and the existing refusal | `mock/revisions.ts` | Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| Several attempts after the live revision: the newest is named; a running one counts | `rollbackOutcome.spec.ts` → "finds the newest attempt after the live revision, whatever its state" | Pass |
| Accessibility with the button and its reason | `PublishHistory.spec.tsx` → "has no accessibility violations with the live revision offered (Git Issue 182)" | Pass |
| The later attempt still running, then failed | `PublishHistory.spec.tsx` → "says that the later attempt is still running, and why the live revision is offered once it failed (Git Issue 182)" | Pass |
| A colleague's publish since the page was read (FR-006) | `PublishHistory.spec.tsx` → "asks nothing and shows the current data when a colleague's publish landed meanwhile (Git Issue 182)" | Pass |
| What is live can't be read again (FR-006) | `PublishHistory.spec.tsx` → "asks nothing when what is live could not be read again, and says so (Git Issue 182)" | Pass |
| The live revision on a later page of the history | `PublishHistory.spec.tsx` → "says where to find the live revision when many attempts failed after it, until it is loaded (Git Issue 182)" | Pass |
| The editor leaves the page during that check | `PublishHistory.spec.tsx` → "does not ask once the editor left the page while it read what is live (Git Issue 182)" | Pass |
| An attempt that stopped without an outcome | `PublishHistory.spec.tsx` → "offers the live revision after an attempt that stopped without an outcome, not calling it running (Git Issue 182)" | Pass |
| The same refusal twice | `PublishHistory.spec.tsx` → "announces a repeated refusal again, and keeps no old message behind the confirmation (Git Issue 182)" | Pass |
| The buttons during that check | `PublishHistory.spec.tsx` → "disables the buttons while it reads what is live, then asks (Git Issue 182)" | Pass |
| The refusal's reload fails too | `PublishHistory.spec.tsx` → "moves the focus to "Live revision" when the refusal's reload fails too and takes the button away (Git Issue 182)" | Pass |
| The history not yet read again after the page's own action | `PublishHistory.spec.tsx` → "waits with "Roll back to this" until the action just made shows in the history (Git Issue 182)" | Pass |
| An older server | Not automated (section 7) | Not run |

## 5. Manual & Exploratory Checklist

Seen on 2026-12-29, headless, sample data, signed in as an editor, no console error:

- [x] A failed publish makes revision 4; revision 3 gets the reason and the button without a reload.
- [x] Button (by keyboard), confirmation, "Rolled back to revision 3 as revision 5"; the reason goes, focus is on revision 3's button.
- [x] 360px, 768px and 1280px wide: no sideways scrolling. The dark theme at 1280px.
- [ ] The reviews' changes (T008 to T011, T016 to T021), made after this check
- [ ] A screen reader
- [ ] Firefox, Safari, Edge
- [ ] Against a real API

## 6. Results

### `CI=true npm run verify`

On `697493e`, after both reviews' fixes and the merge of `develop`, in the gate container (`node:22-bookworm-slim`, `git` installed, a fresh `node_modules`), 2026-12-30. The
commit after it changes documents only.

| Gate | Result | Notes |
| --- | --- | --- |
| lint | Pass | 0 warnings, 0 errors |
| typecheck | Pass | |
| test | Pass | 288 of 288 suites, 6701 of 6701 tests |
| build and size | Pass | initial JS 139.04 kB gzip (budget 150 kB) |

### Coverage

| Scope | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| All files | 94.62% | 87.66% | 96.93% | 96.32% |
| `src/features/publish/components/` | 98.56% | 92.85% | 98.24% | 98.92% |
| `src/features/publish/model/` | 90.97% | 90.9% | 100% | 90.67% |

## 7. Known Gaps & Risks

- The API's part must be released first or together: an older API still answers `ROLLBACK_TARGET_LIVE`.
- A publish that lands between the page's check and the rollback is not caught: the API does not take the live number the
  editor saw. For an issue of its own.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
| Reviewer | | | |
