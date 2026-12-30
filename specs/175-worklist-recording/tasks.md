---
description: "Tasks for Git Issue 41, slice 2 (web): record in the browser"
---

# Tasks: Record in the browser from the worklist (Git Issue #41, web)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md)

**Tests**: MANDATORY, written first and seen failing.

## Commits

One task = one commit with its code, its tests and its `[X]`: `<type>(175-worklist-recording): <TaskID> <summary>`, body
`Spec: specs/175-worklist-recording/tasks.md#<TaskID>` and `Gates (fast mode): …`.

## Phase 1: Foundational

- [X] T001 One audio file field: `AudioFileField` moves from `src/features/library/components` to
  `src/shared/ui/audio-file-field.tsx`, and `UploadRecordingDialog.tsx` uses it instead of its copy. Tests:
  `audio-file-field.spec.tsx`, and the two dialogs' specs unchanged.
- [X] T002 [US2] The site's own pages may use the microphone: `docker/web/Caddyfile`, `scripts/web-image/check-server.mjs`,
  `docs/deploy.md`. Tests: `src/app/webImage.spec.ts`.

## Phase 2: User Stories 1 and 2 - record, or say why not (P1)

**Independent test**: `npx jest src/features/worklist`.

- [X] T003 [US2] `model/recorder.ts`: the format to record in and the words for each reason. Tests: `recorder.spec.ts`.
- [X] T004 [US1] [US2] `useRecorder.ts` and `RecordField.tsx`: record, stop, listen, record again, the limit, the reasons,
  letting the microphone go. Tests: `RecordField.spec.tsx`, with the fake microphone `src/test/microphone.ts`.
- [ ] T005 [US1] The dialog sends a file or a recording. Tests: `UploadRecordingDialog.spec.tsx`.

## Phase 3: The documents (fragments in `docs/specs/changes/`)

- [ ] T006 PRD: what of R-63 is built; fragment `41-prd.md`.
- [ ] T007 UISPEC: S40's dialog; fragment `41-uispec.md`.
- [ ] T008 DEVSPEC: 13.2, the shared field and the header; fragment `41-devspec.md`.
- [ ] T009 TESTSPEC: the specs; fragment `41-testspec.md`.
- [ ] T010 `CHANGELOG.md`.

## Phase 4: The checks

- [ ] T011 The full `verify`; `test-plan.md` and the TESTSPEC section 7 entry (fragment `41-testspec-7.md`).

## Dependencies and strategy

T001 → T002 → T003 → T004 → T005 → T006 to T011. No two tasks run in parallel.
