# Test Plan: Record in the browser from the worklist

**Feature**: `specs/175-worklist-recording/` | **Branch**: `41-worklist-slice2` | **Date**: 2026-12-30
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Draft (automated part run; nothing was looked at in a browser, section 5)

## 1. Scope

### In scope

- Recording in the upload dialog of the recording worklist, the shared audio file field, and the web image's microphone
  header.

### Out of scope

- "To be created" placeholders: parked (the API's `specs/175-worklist-recording/spec.md`, "Decisions for George").
- What the API accepts: its own scenarios (`phonics.api.feature`, `media-types.service.feature`).

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (components) | Jest + React Testing Library + user-event, on a fake microphone (`src/test/microphone.ts`) | `src/features/worklist/components/*.spec.tsx`, `src/shared/ui/audio-file-field.spec.tsx` |
| Domain logic | Jest | `src/features/worklist/model/recorder.spec.ts` |
| Web image | Jest on the Caddyfile | `src/app/webImage.spec.ts` |
| Manual | A real browser with a microphone (section 5) | n/a |

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file and test | Status |
| --- | --- | --- | --- |
| US1 | AC1 record and stop | `RecordField.spec.tsx` "records, stops, offers the recording…", "shows how long…" | Pass |
| US1 | AC2 listen, record again | `RecordField.spec.tsx` "records, stops, offers the recording…", "replaces the recording only once…" | Pass |
| US1 | AC3 the same upload | `UploadRecordingDialog.spec.tsx` "uploads the recording with its note…" | Pass |
| US1 | AC4 the last of a file and a recording | `UploadRecordingDialog.spec.tsx` "sends only the last…" | Pass |
| US1 | AC5 stop before uploading; closing | `UploadRecordingDialog.spec.tsx` "asks for a file or a recording…"; `RecordField.spec.tsx` "lets the microphone go when it is left…" | Pass |
| US1 | AC6 the 5 MB stop | `RecordField.spec.tsx` "stops by itself near 5 MB…" | Pass |
| US2 | AC1 a browser that cannot record | `RecordField.spec.tsx` "says why there is no recording…", `recorder.spec.ts` | Pass |
| US2 | AC2 refused, missing, in use | `RecordField.spec.tsx` "says why the microphone was refused…", `recorder.spec.ts` "says in words…" | Pass |
| US2 | AC3 the site's header | `webImage.spec.ts` "sends exactly the four security headers…" | Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| The microphone given after the dialog closed | `RecordField.spec.tsx` "lets go of a microphone that is given after…" | Pass |
| The microphone unplugged | `RecordField.spec.tsx` "keeps what was recorded…" | Pass |
| Recording again fails beside an earlier recording | `RecordField.spec.tsx` "says only what went wrong…" | Pass |
| The recorder cannot be made or started | `RecordField.spec.tsx` "lets the microphone go when the recorder cannot be…" | Pass |
| A file chosen while the browser waits for an answer | `UploadRecordingDialog.spec.tsx` "takes a file while…" | Pass |
| A bad file refused beside a recording | `UploadRecordingDialog.spec.tsx` "sends the recording beside a clean file field…" | Pass |
| Nothing recorded | `RecordField.spec.tsx` "says when nothing was recorded" | Pass |
| A failed upload | `UploadRecordingDialog.spec.tsx` "uploads the recording with its note, and keeps both…" | Pass |
| Recording again while it uploads | `UploadRecordingDialog.spec.tsx` "does not record again…" | Pass |

## 5. Manual & Exploratory Checklist

- [ ] A real recording in Chrome, Edge, Firefox and Safari (18.4 or later): the sound, its playback, the upload
- [ ] Quiet sounds recorded alone, /s/ and /f/ above all, against the same sounds from a phone or a recorder: the browser's
  own noise suppression and gain control are on (`{ audio: true }`) and may soften or cut them
- [ ] The permission question: allowed, blocked, and dismissed
- [ ] Safari before 18.4: no "Record" button, the reason instead
- [ ] The built image: `check-server.mjs`, and the browser asks for the microphone there
- [ ] A game preview that uses the microphone behaves as before
- [ ] Keyboard only; a screen reader on the status and the player
- [ ] The dialog at 360px and 1280px, light and dark
- [ ] A recording played by the apps, an iPhone among them (the spec's D-A)

## 6. Results

Fast mode: lint, typecheck and the touched folders' tests per commit (counts in each commit's `Gates` line). The full
`npm run verify` and its counts are in the TESTSPEC, section 7.

## 7. Known Gaps & Risks

- Every recording test runs on a fake: no test proves what a real browser records.
- WebM and Ogg may not play on older iPhones and iPads.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
| Reviewer | | | |
