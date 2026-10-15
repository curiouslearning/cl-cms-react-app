---
description: "Task list for the QA follow-ups"
---

# Tasks: QA Follow-ups

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md)

**Tests**: Constitution III. Each task writes its failing test first.

## Format: `[ID] [Story] Description`

## Phase 1: Fixes

- [X] T001 [US1] D-1: the signed-out state records how the session ended; a deliberate sign-out forgets the page; an
  expiry remembers it for the same person only (`SessionProvider`, `session-context`, `guards`; App-level tests for
  the four acceptance scenarios)
- [X] T002 [US2] D-2: `fmtShortTime` in local time; `LocalTime` with the full local date, time and zone as tooltip;
  used for token "Created" and manifest "Last edited"; Jest pins `TZ=UTC`
- [X] T003 [US3] Request ids on every error answer that has one (`transport.ts`); update spec 003's mapping row
- [X] T004 [US4] Plain-language outage screen: reason kind + detail (`model/outage.ts`, `SessionProvider`,
  `ServerUnavailable`)
- [X] T005 [US5] Upload busy state: spinner in the in-flight button and a polite "Uploading…" status

## Phase 2: Delivery

- [X] T006 `npm run verify` (size gate included), coverage; CHANGELOG; `test-plan.md`

## Phase 3: Second browser QA run

- [X] T007 Fix T001: when a page's requests answer 401 together (User Management sends 2, Upload 3), the second 401
  overwrote the expired user with nobody, so anyone signing in next got the previous person's page. Once signed out,
  later 401s leave the state as it is (`signInLanding.spec`, 2 and 3 concurrent 401s, same and different person)
- [X] T008 Fix T002: the full time sat in a `title`, which only mouse users can reach. `LocalTime` is focusable (with
  the theme's focus ring), described by the full local time for screen readers, and shows it in a tooltip on hover and
  on keyboard focus (`local-time.spec`)
- [X] T009 Fix T004: the no-answer screen said "Can't reach the CMS server" and "Check your connection" twice, and
  any 4xx (429, 403) read "ran into a problem". The sentences no longer repeat the heading or the body, no-answer has
  no detail line, 429 says to try again shortly, and 403 says the server refused (`outage.spec`,
  `ServerUnavailable.spec`)
- [X] T010 Records: test plan (traceability for T007–T009, gates, the production check, coverage) and the process
  note that T001 can't be reverted alone (T004 touches the same files)

## Phase 4: Final QA round

- [X] T011 Fix T008: the time was announced three times (its text, a hidden copy inside it, and the tooltip's
  generated text), and the CSS tooltip was clipped by the table's scrolling container. The time's text is the visible
  time only; the full time is its description once (a `hidden` element); MUI's `Tooltip` shows it on hover and focus
  from a portal (`local-time.spec`)
- [X] T012 A request sent before a sign-out that answers 401 after someone else signed in signed that person out. The
  API layer tags each call with the session generation it was made in (a new one at every sign-in and sign-out) and
  only a 401 from the current generation ends the session (`signInLanding.spec`)
- [X] T013 Fix T009: the outage heading said "Can't reach the CMS server" for a 429 or 403, though the server had
  answered. Each reason has its own heading ("The CMS server is busy", "… refused the session check", "… couldn't
  check your session"); the sentences don't repeat it (`ServerUnavailable.spec`, `outage.spec`)
- [X] T014 Records: test plan (T011–T013, gates with 134.48 kB as the gate prints it, coverage), CHANGELOG
- [X] T015 Fix T011: the focusable `<time>` had an empty accessible name in Edge (the `time` role takes no name from
  its content). It is named by the visible time with `aria-label`, and described by the full time once
  (`local-time.spec` asserts the name and description)
- [X] T016 Fix T013: the alert is announced on its own, but some sentences began "It…" and the 403 one never said what
  happened. Every alert sentence names the server and says what happened; the three "answered, but the check failed"
  reasons share the heading "The CMS can't check your session" (`outage.spec`, `ServerUnavailable.spec`)
- [X] T017 Records: size figures from a clean checkout, the Tooltip chunk's prefetching, and the note that T014's
  CHANGELOG lines landed in spec 004's T058 commit

## Dependencies

T001 → T002 → T003 → T004 → T005 → T006 (independent fixes, done in order for one-commit-per-task clarity).
