# Implementation Plan: Record in the browser from the worklist (web)

**Branch**: `41-worklist-slice2` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/175-worklist-recording/spec.md`

## Summary

The upload dialog of S40 gets a recorder on the browser's `MediaRecorder`. A take is a `File` like a chosen one, so the
upload path is unchanged. The audio file field, copied in slice 1, becomes one shared component. The web image's
`Permissions-Policy` lets the site's own pages use the microphone.

## Technical Context

**Language/Version**: TypeScript strict, React 19

**Primary Dependencies**: MUI; no new dependency (`MediaRecorder` and `getUserMedia` are the platform's)

**Storage**: none (a take lives in memory)

**Testing**: Jest, React Testing Library, `jest-axe`; a fake `MediaRecorder` and microphone at the edge (jsdom has none)

**Target Platform**: the staff web app, on HTTPS or localhost (browsers give a microphone nowhere else)

**Project Type**: web application

**Performance Goals**: nothing in the start-up bundle; the worklist is already its own lazy chunk

**Constraints**: 5 MB; WebM or Ogg; zero axe violations

**Scale/Scope**: one dialog

## Constitution Check

- I. Strict types: pass.
- II. `src/features/worklist`: the rules in `model/recorder.ts` (no React), the hook and the field in `components/`. The
  file field has two consumers, so it moves to `shared/ui`.
- III. Tests first, each rule once: the format and the reasons in `model/recorder.spec.ts`; the recorder's behaviour in
  `RecordField.spec.tsx`; what is sent in `UploadRecordingDialog.spec.tsx`; the file field in
  `audio-file-field.spec.tsx`; the header in `webImage.spec.ts`.
- IV. Fast mode at each commit; the full `verify` once at the end, as this task asks.
- V. MUI and theme tokens only. The player is the browser's `<audio controls>`, which MUI has no part for.
- VI. One button whose words change, so focus stays; a polite status; the axe check of the dialog with a take in it.
- VII. Lazy already. VIII. Spec Kit straight through. IX. No dependency.

No violation; re-checked after the design.

## Project Structure

```text
src/shared/ui/audio-file-field.tsx                      # moved from features/library, with what the dialog needs
src/features/worklist/model/recorder.ts                 # the format to record, why recording failed
src/features/worklist/components/useRecorder.ts         # asking, recording, the take
src/features/worklist/components/RecordField.tsx        # the button, the status, the player
src/features/worklist/components/UploadRecordingDialog.tsx
docker/web/Caddyfile, scripts/web-image/check-server.mjs, docs/deploy.md
```
