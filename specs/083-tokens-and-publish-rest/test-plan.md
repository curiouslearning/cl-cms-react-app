# Test Plan: Tokens can't change app-facing content without a person (web)

**Feature**: `specs/083-tokens-and-publish-rest/` | **Branch**: `083-tokens-and-publish-rest-web` | **Date**: 2026-12-22
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (CI's full run on the pull request pending)

## 1. Scope

### In scope

- US1 an AI client's pending picture or recording in the library's asset panel ("Waiting for review"), Accept and
  Discard for editors, the refusal; the client's `mediaDrafts` and its two calls; the mock's media drafts and seeded
  draft. US2 the upload cards for editors only, the mock's 403 for a contributor, the contributor-only rules removed.

### Out of scope

- The API's rules (which writes become drafts, the bearer refusals, supersede, the migration): the API branch
  `083-tokens-and-publish-rest` tests them. A list of every media draft, a mark on the list's rows, the audit log.

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behaviour (components) | Jest + React Testing Library + user-event + jest-axe | `AssetMediaDrafts.spec.tsx`, `UploadCards.spec.tsx` |
| Domain words and rules | Jest | `model/mediaDrafts.spec.ts`, `model/uploadRules.spec.ts` |
| Client decoding | Jest + `fakeFetch` | `http/libraryDto.spec.ts`, `http/library.spec.ts`, `http/createHttpApi.spec.ts` |
| Mock rules | Jest | mock `library.spec.ts`, `createMockApi.spec.ts` |
| Static analysis | `tsc -b`, oxlint | `npm run typecheck`, `npm run lint` |

**Environments**: Node 22 in `node:22-bookworm-slim` (Docker), jsdom; the mock app in a browser for the layout check.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Status |
| --- | --- | --- | --- |
| US1.1 | The draft in words, its file, who sent it | `AssetMediaDrafts.spec.tsx` → "shows a pending recording in words, with its file to play and who sent it, apart from the served audio" | ✅ |
| US1.2 | Accept: toast, the file served | `AssetMediaDrafts.spec.tsx` → "accepts: the draft goes, the recording is the accepted file, and a status says so" | ✅ |
| US1.3 | Discard after a confirmation | `AssetMediaDrafts.spec.tsx` → "discards: the draft goes and the recording stays as it was" | ✅ |
| US1.4 | Contributors: no buttons | `AssetMediaDrafts.spec.tsx` → "shows a contributor the draft without Accept or Discard" | ✅ |
| US1.5 | A refusal with Reload | `AssetMediaDrafts.spec.tsx` → "explains a refusal next to the buttons (a draft reviewed meanwhile)" | ✅ |
| US1 words | Picture, recording, a sound's recording | `mediaDrafts.spec.ts` → "names a picture, a recording, and the recording of one of a letter's sounds" | ✅ |
| US2.1 | A contributor sees the slug cards and the note | `UploadCards.spec.tsx` → "shows a contributor the slug cards only, and says who uploads" | ✅ |
| US2.2 | The mock refuses a contributor's upload | `createMockApi.spec.ts` → "refuses uploads from contributors (403), whatever the kind" | ✅ |
| FR-001 | Decoding, `[]` from an older API, an address elsewhere dropped | `libraryDto.spec.ts` → the three "(Git Issue 83)" cases | ✅ |
| FR-002 | The calls | `library.spec.ts` → "accepts and discards a media draft …"; `createHttpApi.spec.ts` → the two new members | ✅ |
| FR-003 | The mock as the API | mock `library.spec.ts` → the four "media drafts (Git Issue 83)" cases | ✅ |
| FR-004 | axe | `AssetMediaDrafts.spec.tsx` → "has no accessibility violations with a draft shown" | ✅ |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| A reviewed or unknown draft (409, 404) | mock `library.spec.ts`; `AssetMediaDrafts.spec.tsx` (409) | ✅ |
| A draft of an unknown field | `libraryDto.spec.ts` → refused at `$.mediaDrafts[0].field` | ✅ |
| A file address off the API's origin | `libraryDto.spec.ts` → the draft is dropped | ✅ |

## 5. Manual & Exploratory Checklist

- [X] Layout at 360 and 1024 px in the mock app (word "map"): no sideways scroll (`scrollWidth` equals the width), the
  draft box wraps; Accept serves the file and the section goes
- [ ] Against the API branch: a recording sent with an MCP token appears, is accepted, and the public URL serves it

## 6. Results

Fast mode at every task commit (lint, typecheck, the touched folders' specs and the five whole-tree specs); see each
commit's `Gates` line. Red first: T001 8 failed, T002 6 failed and one spec could not load, T003 3 failed. The whole `npx jest --maxWorkers=2` before T006: 271 suites, 6279 passed.
