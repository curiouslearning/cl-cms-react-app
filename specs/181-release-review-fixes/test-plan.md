# Test Plan: Four small fixes from the 29 Dec release review

**Feature**: `specs/181-release-review-fixes/` | **Branch**: `181-release-review-fixes` | **Date**: 2026-12-29
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

## 1. Scope

### In scope

- US1: audit log rows while entries load. US2: the languages dialog after a conflict. US3: a cancelled save.
  US4: the delete question. FR-005 and FR-006: the sample data.

### Out of scope

- The API, which does not change; the shared messages area while a dialog is open (section 7).

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| Behaviour (pages) | Jest, React Testing Library, user-event, jest-axe | `AuditLogPage.spec.tsx`, `UsersPage.reviewers.spec.tsx`, `LanguagesPage.spec.tsx` |
| Sample data | Jest | `src/shared/api/mock/curation.spec.ts` |
| Static analysis, build, size | `tsc -b`, oxlint, Vite | `npm run verify` |
| Browser | A headless Chromium-based browser on the dev server's sample data | section 5 |

**Environments**: Node 22 in Docker (`node:22-bookworm-slim`), jsdom.

## 3. Traceability Matrix

`R` is `UsersPage.reviewers.spec.tsx`; every test passes.

| Story | Acceptance criterion | Spec file → test name |
| ----- | -------------------- | --------------------- |
| US1.1, US1.2, US1.3 | Rows on screen open nothing while a page or a filter's entries load, are announced as unavailable and focusable, and open once loaded | `AuditLogPage.spec.tsx` → "opens nothing from the rows on screen while %s load, and opens one once loaded (Git Issue 181)" (2 rows); the hover colour and the pointer are not tested |
| US2.1, US2.2 | After a conflict: the reason, the real list, and a second save that works | R → "does not give back a language another admin took away while the dialog was open: it says why, shows the real list and saves from there (Git Issue 181)" |
| US2.3 | A language deleted meanwhile | R → "goes on without a reviewer's language that was deleted since the page loaded, and saves the others (Git Issue 181)" |
| US2.4 | No reviewer to go on with, or no list | R → "refuses languages for a reviewer who is staff by now: the dialog closes, the reason and the real role show"; "closes the dialog with the reason when the users cannot be loaded again after a conflict (Git Issue 181)" |
| US3.1 | A cancelled save that succeeds | R → "leaves another reviewer's dialog and its ticks alone when it succeeds" |
| US3.2 | A cancelled save that fails | R → "says whose languages were not saved, and why, when it fails"; "says so when it is refused as out of date, and leaves the open dialog of %s alone" (2 rows) |
| US3.3 | The dialog still open | R → "changes a reviewer's languages in a dialog"; "keeps the dialog open with the reason when the change fails" |
| US4.1 | Neither the question nor the tooltip calls the language empty | `LanguagesPage.spec.tsx` → "deletes a language without games after confirmation"; "says why a language cannot be deleted when recordings of it are kept, without calling it empty first (Git Issues 39 and 181)" |

## 4. Edge Cases & Negative Tests

| Case | Covered by |
| ---- | ---------- |
| A language deleted while ticked, which the reviewer did not have | R → "leaves out of what is saved a language deleted while its box was ticked, which the reviewer did not have" |
| The same reviewer's dialog opened again while the first save runs | R → "leaves the same reviewer's dialog, opened again, alone when it succeeds; its own save then starts from what was saved"; the second row of US3.2's last case |
| Focus when the dialog closes itself (review L1) | R, the two cases of US2.4; "puts the focus on "Reactivate" when the dialog closes itself because the reviewer was deactivated (Git Issue 181)" |
| Focus after a cancelled save, when the reviewer was deactivated (second review) | R → "moves the focus of "Change languages" to the row's action when the reviewer turns out to be deactivated" |
| FR-005: the sample data drops a deleted language | `curation.spec.ts` → "takes a deleted language from every reviewer (Git Issue 61)" (there before) |
| FR-006: one reading of the clock | `curation.spec.ts` → "makes a token expire 90 days after it is created, as the API does (contract McpToken.expiresAt)", with a clock that moves at every reading |

## 5. Manual & Exploratory Checklist

Run on 2026-12-29, before the reviews' fixes (T011 to T021) and not again after them, by a script against `npm run dev`'s server in mock mode, in headless Brave (Chromium) with a new
profile and every host but 127.0.0.1 blocked, at 1360 by 900:

- [X] US1: with page 2 held back, the row's button is dimmed (opacity 0.5; since T014 the whole row) and `aria-disabled`, neither it nor the row
  has the hand pointer; a click on the button, a click on the row and Enter leave `?page=2`; it keeps focus; the first
  row of page 2 then opens.
- [X] US2: the message, English alone ticked, and the second save stored.
- [X] US3: with Asha's dialog open, Juma's save that succeeds and one that fails leave it and its ticks alone; the
  messages show.
- [X] US4: the question and the tooltip.
- [X] No uncaught error in the page.
- [ ] Not run: a screen reader; the real API; in a browser, what T011 to T021 changed (the neutral message, the dialog
  opened again, focus after the dialog closes itself or was cancelled out of, the whole row dimmed without a hover colour).

## 6. Results

### Full run

The gate container (`node:22-bookworm-slim` with `git`), `CI=true npm run verify` on the branch at `4c7a38c`:

| Gate | Result |
| ---- | ------ |
| lint | 0 errors |
| typecheck | 0 errors |
| test | 288 suites, 6675 tests passed |
| build, size | initial JS 139.05 kB gzip (budget 150 kB) |

### Coverage

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| All files | 94.61% | 87.62% | 96.92% | 96.3% |

## 7. Known Gaps & Risks

- While a dialog is open, a screen reader does not reach the messages area behind it, so a cancelled save's failure is
  seen but may not be announced. It is so for every message shown with a dialog open; not changed here.
- Between the press on "Next" and the page's next drawing (about 40 ms in the browser run) a row can still be picked.
  It then opens and stays open, on its own page: "Next" is what gives way.

- For a follow-up (review L2): the 2.6 s message is the only explanation when the languages dialog closes itself.
- For a follow-up (review L3): an older list of users can arrive after a newer change to a row and shows the older row.

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | | | |
| Reviewer | | | |
