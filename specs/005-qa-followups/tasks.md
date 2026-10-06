---
description: "Task list for the QA follow-ups"
---

# Tasks: QA Follow-ups

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md)

**Tests**: Constitution III. Each task writes its failing test first.

## Format: `[ID] [Story] Description`

## Phase 1: Fixes

- [ ] T001 [US1] D-1: the signed-out state records how the session ended; a deliberate sign-out forgets the page; an
  expiry remembers it for the same person only (`SessionProvider`, `session-context`, `guards`; App-level tests for
  the four acceptance scenarios)
- [ ] T002 [US2] D-2: `fmtShortTime` in local time; `LocalTime` with the full local date, time and zone as tooltip;
  used for token "Created" and manifest "Last edited"; Jest pins `TZ=UTC`
- [ ] T003 [US3] Request ids on every error answer that has one (`transport.ts`); update spec 003's mapping row
- [ ] T004 [US4] Plain-language outage screen: reason kind + detail (`model/outage.ts`, `SessionProvider`,
  `ServerUnavailable`)
- [ ] T005 [US5] Upload busy state: spinner in the in-flight button and a polite "Uploading…" status

## Phase 2: Delivery

- [ ] T006 `npm run verify` (size gate included), coverage; CHANGELOG; `test-plan.md`

## Dependencies

T001 → T002 → T003 → T004 → T005 → T006 (independent fixes, done in order for one-commit-per-task clarity).
