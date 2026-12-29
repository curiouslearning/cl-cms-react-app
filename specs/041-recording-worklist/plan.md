# Implementation Plan: Recording worklist page (web)

**Branch**: `41-recording-worklist` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/041-recording-worklist/spec.md`

## Summary

One page, S40, at `/library/worklist`, on the API's `GET /api/languages/{code}/worklist`: the games' needs, the filters,
the list, and a dialog that uploads through the clients the library already uses (`words.uploadAudio` and so on).

## Technical Context

**Language/Version**: TypeScript strict, React 19

**Primary Dependencies**: MUI, React Router 7; no new dependency

**Storage**: none (the view is in the address)

**Testing**: Jest, React Testing Library, `jest-axe`

**Target Platform**: the staff web app, desktop and phone widths

**Project Type**: web application (single repository, feature folders)

**Performance Goals**: the start-up bundle stays under its 150 kB budget; the page is its own lazy chunk

**Constraints**: zero axe violations; light and dark

**Scale/Scope**: 50 rows a page; one page, one dialog

## Constitution Check

- I. Strict types: the client decodes every field of the answer.
- II. Features: a new feature `src/features/worklist` with its `index.ts`. It imports `auth` and `current-language`
  through their entries and `@/shared`; the library changes by one link in its header.
- III. Tests first, each rule once at its lowest layer: the address in `model/worklistParams.spec.ts`; the request in
  `http/library.spec.ts`; the mock in `mock/worklist.spec.ts`; the page in `WorklistPage.spec.tsx`; the dialog in
  `UploadRecordingDialog.spec.tsx`.
- IV. Gates: fast mode at each commit; the full `verify` once at the end, as this task asks.
- V. UI: MUI and theme tokens only, shared building blocks (`PageHeader`, `FilterBar`, `SectionCard`, `Table`, `Dialog`).
- VI. Accessibility: the page joins the axe sweep of the three roles; each upload button names its item and sound; focus goes
  to the list's heading when the row it was on is gone.
- VII. The page is lazy.
- VIII. Spec Kit straight through; the living documents last, one commit each.
- IX. No dependency.

No violation; re-checked after the design.

## Project Structure

### Documentation (this feature)

```text
specs/041-recording-worklist/
├── spec.md, plan.md, research.md, quickstart.md, tasks.md, test-plan.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/features/worklist/
├── index.ts
├── components/WorklistPage.tsx            # the address, the request, the states
├── components/WorklistGames.tsx           # what each game still needs
├── components/WorklistTable.tsx           # the rows and the pages
├── components/UploadRecordingDialog.tsx   # one recording: file, note, upload
└── model/worklistParams.ts                # the view and the address
src/shared/api/                            # types, LibraryApi.worklist, http/library.ts, mock/worklist.ts
src/app/                                   # route, lazy page, loader, axe sweep
src/features/library/components/LibraryHeader.tsx   # the link
```

**Structure Decision**: `worklist` joins `LibraryApi`, as it reads the library; its own feature folder keeps the
library's files, which Git Issue #40 changes at the same time, almost untouched.
