# Test Plan: Play a game with the library as it is now

**Feature**: `specs/057-library-preview/` | **Branch**: `57-library-preview` | **Date**: 2026-12-31
**Spec**: [spec.md](./spec.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Built; the full run is CI's on the pull request

## 1. Traceability

| Acceptance criterion | Spec file → test name |
| -------------------- | --------------------- |
| US1.1, US1.5 every role, in QA too, not on a removed game | `LanguageAppsTab.spec.tsx` → "gives every staff role "Play draft" on each game that is not removed, in QA too, and opens the game" |
| US1.2 the note | `DraftPreviewDialog.spec.tsx` → "plays the game and says it is a draft that reaches no app, for 30 minutes, with a real phone still to check" |
| US1.3 another document; FR-003 axe | `DraftPreviewDialog.spec.tsx` → "starts the game again with another gameplay document, and keeps focus on the choice" |
| US1.4 the reason | `DraftPreviewDialog.spec.tsx` → "says why a game cannot be played"; mock `createMockApi.spec.ts` → "plays a language's game with the document asked for, else the first by name, and refuses what the API refuses" |
| FR-001 the call | `http/content.spec.ts` → "creates a draft preview of a language's game, with or without a chosen document, and checks its entry" |
| FR-002 frame, console, watchdog | `PreviewDialog.spec.tsx`, unchanged |

## 2. Results (fast mode)

| Gate | Result |
| ---- | ------ |
| lint, typecheck | 0 errors |
| `src/shared/api`, `src/test`, `preview`, `languages`, `inventory`, the source rules | 4439 of 4439 |
| build and size | 140.04 of 150 kB, no chunk cycle |

Coverage was not run on this machine; CI's `verify` runs it.

## 3. By hand, before a release

- On the test server: change a letter, press "Play draft" on Feed The Monster, and see the change.
- On a real phone: open the CMS, play the same draft, and listen to a new recording.

## 4. Not checked

- The web app against the real API, its dialog in a browser, and any phone.
