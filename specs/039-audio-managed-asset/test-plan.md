# Test Plan: Audio as a managed asset (web)

**Feature**: `specs/039-audio-managed-asset/` | **Branch**: `39-audio-managed-asset-web` | **Date**: 2026-12-28
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (section 5 is open)

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1 to US3 of Git Issue #39's web part: the list of recordings, the note with an upload, the words of the confirmations.

### Out of scope

- What the API keeps and answers: tested in cl-cms-express-api (`specs/162-audio-managed-asset`).
- A snapshot's or a deleted item's recordings, and serving an old recording again: no screen (spec, Clarifications).

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (components) | Jest + React Testing Library + user-event, on the mock API | `src/features/library/components/`, `src/features/graphemes/components/`, `src/shared/ui/` |
| Domain logic | Jest | `src/features/library/model/mediaDrafts.spec.ts` |
| Client and mock | Jest | `src/shared/api/http/`, `src/shared/api/mock/library.spec.ts` |
| Contract | Jest over the API's schemas | `src/test/contractFixtures.spec.ts` |
| Static analysis | `tsc -b` (strict), oxlint | `npm run typecheck`, `npm run lint` |
| Manual / exploratory | Browser + assistive tech (see §5) | n/a |

**Environments**: Node 22 in `node:22-bookworm-slim`, jsdom (automated); no browser yet (manual).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Status |
| --- | --- | --- | --- |
| US1-1 | Listed newest first, played, the served one marked | `AssetRecordings.spec.tsx` → "lists the recordings when opened, newest first, the served one marked in words, each to play" | ✅ Pass |
| US1-1 | A letter's by sound | `mediaDrafts.spec.ts` → "numbers a recording, and names a letter's sound", "follows the order of the letter's sounds, a removed sound's last; without sounds, the order given", "numbers the ones that read the same"; `AssetRecordings.spec.tsx` → "lists a letter's recordings in its sounds' order, a removed sound's last, no two players with one name" | ✅ Pass |
| US1-2 | The uploader, not for a contributor | `AssetRecordings.spec.tsx` → "names no uploader when the API gives none (a contributor)"; mock `library.spec.ts` → "hides who uploaded a recording from a contributor" | ✅ Pass |
| US1-3, US1-4 | From before versions were kept; none | `AssetRecordings.spec.tsx` → "says when a recording is from before versions were kept, and when there is none" | ✅ Pass |
| US1-5 | A failed load | `AssetRecordings.spec.tsx` → "shows a failed load with "Try again", and the rest of the panel works" | ✅ Pass |
| US1-6 | The open list follows a change | `AssetRecordings.spec.tsx` → "follows a removal while it is open: the recordings stay, none is served" (a replace and an accept reload the panel the same way) | ✅ Pass |
| US2-1, US2-2 | The note goes with the file; stays after a failure | `AssetAudio.spec.tsx` → "sends the note with the recording and empties the field; a failed upload keeps it", "keeps a note that was typed while the recording uploaded: it is for the next one"; `media-file.spec.tsx` → "empties the note after an upload, unless it was changed meanwhile (Git Issue 39)" | ✅ Pass |
| US2-3 | A letter's sound | `SoundsSection.spec.tsx` → "sends a note with the sound’s recording (Git Issue 39)" | ✅ Pass |
| US3-1 | The confirmation's words | `AssetActions.spec.tsx` → "does nothing when the confirmation is cancelled" (a word; the other types' texts by reading); removing a recording: `AssetAudio.spec.tsx` → "removes the audio after a confirmation" (its text), `media-file.spec.tsx` → "says a kept recording stays when it is removed (Git Issue 39); an image has no such line" | ✅ Pass |
| US3-2 | A draft's note | `AssetMediaDrafts.spec.tsx` → "shows a pending recording in words, with its file to play and who sent it, apart from the served audio" | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| A file address on another origin | `libraryDto.spec.ts` → "reads an item's recordings, the file address made absolute, and drops one whose file is elsewhere (Git Issue 39)" | ✅ |
| An API without notes | `libraryDto.spec.ts` → "reads a media draft without a note from an older API (Git Issue 39)" | ✅ |
| A language with recordings is not deleted (R-09, R-60) | `LanguagesPage.spec.tsx` → "says why a language cannot be deleted when recordings of it are kept (Git Issue 39)" | ✅ |
| Accessibility of the open list | `AssetRecordings.spec.tsx` → "has no accessibility violations with the list open" | ✅ |

## 5. Manual & Exploratory Checklist

Nothing here was done yet: the feature was not opened in a browser.

- [ ] An old and the current recording play in Chrome, Firefox and Safari against the API (the file needs the session cookie)
- [ ] Keyboard-only: "Show recordings", each player and the note are reachable and operable
- [ ] Screen reader announces the expanded state and names each player
- [ ] Contrast in the light and dark themes; layout at 360, 768 and 1280 px

## 6. Results

Fast mode (Git Issue #143): lint, typecheck and the touched folders' specs at every commit, in the gate container. The
full `CI=true npm run verify` passed there on 28 December 2026, after the review's changes (exit code 0; build, and size
138.60 kB of 150 kB). A run before it, on the same code with the machine busy, had 8 of 6398 tests fail; the ones seen
were timeouts.

## 7. Known Gaps & Risks

- The API must be released first: with an older API "Show recordings" answers "Couldn't load the recordings".

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
| Reviewer | | | |
