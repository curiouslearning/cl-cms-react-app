# Tasks: Audio as a managed asset (web)

**Input**: [spec.md](spec.md), [plan.md](plan.md). Git Issue #39. Tests are mandatory and written first. One commit per
task, fast mode. Source comments say "Git Issue 39", never "#" and the number.

## Phase 1: Client and mock

- [X] T001 [US1] [US2] `AudioVersion`, `library.audioVersions`, the uploads' `note` and `MediaDraft.note` over HTTP and in
  the mock; the contract snapshot refreshed from the API branch. Tests: `http/libraryDto.spec.ts`, `http/library.spec.ts`,
  `http/words.spec.ts`, mock `library.spec.ts`.

## Phase 2: Screens

- [X] T002 [US1] The panel's "Recordings" section. Tests: `AssetRecordings.spec.tsx`.
- [X] T003 [US2] The note beside "Upload audio" and "Replace audio", and on a letter's sounds. Tests:
  `AssetAudio.spec.tsx`, `SoundsSection.spec.tsx`.
- [X] T004 [US3] The delete and remove confirmations, and a draft's note. Tests: `AssetActions.spec.tsx`,
  `AssetMediaDrafts.spec.tsx`.

## Phase 3: Documents

- [X] T005 UISPEC (S10, S12) and its fragment.
- [X] T006 DEVSPEC (client, mock) and its fragment.
- [X] T007 PRD (R-60 for the web) and TESTSPEC, their fragments; CHANGELOG; `test-plan.md`.

## Phase 4: Review of the branch

- [X] T008 The confirmations that remove a recording say it is kept (W1). Tests: `AssetAudio.spec.tsx`, `media-file.spec.tsx`.
- [X] T009 Recordings with the same words are told apart: "(1 of 2)" (W2). Tests: `mediaDrafts.spec.ts`,
  `AssetRecordings.spec.tsx`.
- [X] T010 A letter's recordings are listed in the order the panel lists its sounds (W3). Tests: `mediaDrafts.spec.ts`,
  `AssetRecordings.spec.tsx`.
- [X] T011 A note typed while a recording uploads is kept (W5). Tests: `AssetAudio.spec.tsx`, `media-file.spec.tsx`.
- [X] T012 A language that has recordings cannot be deleted: the refusal is shown. Tests: `LanguagesPage.spec.tsx`, mock
  `library.spec.ts`.
- [X] T013 The contract snapshot refreshed from the API branch after its review (W4).
- [X] T014 UISPEC, DEVSPEC, PRD, TESTSPEC and their fragments; `test-plan.md`.
- [X] T015 TESTSPEC: `AssetAudio.spec.tsx` has 14 cases (the second review; the other rows this branch touched recounted, unchanged).
