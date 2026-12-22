---

description: "Tasks for spec 083, tokens can't change app-facing content without a person (web)"
---

# Tasks: Tokens can't change app-facing content without a person, web (Git Issue #83)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Prerequisites**: branch `083-tokens-and-publish-rest-web` from `origin/develop`; the API contract of branch
`083-tokens-and-publish-rest` (`docs/openapi.yaml`, read only).

**Tests**: MANDATORY. Each task's cases are written first, run and seen failing, then pass on the task's tree.

## Commits

- One task = one commit: `<type>(083-tokens-and-publish-rest): <TaskID> <summary>`, body
  `Spec: specs/083-tokens-and-publish-rest/tasks.md#<TaskID>`, `Refs curiouslearning/cl-cms-express-api#83` and
  `Gates (fast mode): …`.
- Source comments say "Git Issue 83", never "#" and the number.

## Phase 1: Client and mock

- [X] T001 Decode `mediaDrafts` and the `MediaDraft`; the accept and discard calls over HTTP and in the mock (one
  commit, as `LibraryApi` gains them): the mock's media drafts kept apart from the served files, accept (the draft's
  file served) and discard, editors only, 404 and 409 as the API, one seeded pending recording draft on "map"; the
  contract snapshot refreshed from the API branch. Tests: `http/libraryDto.spec.ts`, `http/library.spec.ts`,
  `mock/library.spec.ts`.

## Phase 2: User Story 1 - See and review a media draft (P1)

- [X] T002 [US1] The words (`model/mediaDrafts.ts`) and the panel's "Waiting for review" section with Accept and
  Discard (confirmed) for editors, the refusal and Reload, axe and wrapping. Tests: `model/mediaDrafts.spec.ts`,
  `AssetMediaDrafts.spec.tsx`.

## Phase 3: User Story 2 - Only editors upload (P1)

- [X] T003 [US2] The upload cards for editors only, with a note for contributors (who still reserve slugs on the
  page); the mock's uploads for editors; the contributor-only upload rules removed (engine settings locked, a book's
  title kept) with their tests. Tests: `UploadCards.spec.tsx`, `uploadRules.spec.ts`, mock `createMockApi.spec.ts`.

## Phase 4: Documents

- [X] T004 UISPEC (S10's draft section; S26 for editors) and its fragment.
- [X] T005 DEVSPEC (client, mock) and its fragment.
- [X] T006 PRD (R-57, R-18 for the web) and TESTSPEC rows, their fragments; CHANGELOG; `test-plan.md`.

## Phase 5: Review (CHANGES REQUESTED) and the restated upload decision

- [X] T007 (E) After Accept or Discard, focus moves to the panel's heading (the section and its buttons are gone);
  UISPEC S10. The TESTSPEC per-file counts of `http/library.spec.ts`, `http/libraryDto.spec.ts` and mock
  `library.spec.ts` follow the tests this change added. Tests: `AssetMediaDrafts.spec.tsx`.
- [X] T008 (A) Decision 1 restated (upload tokens keep uploading; a contributor signed in no longer uploads): the
  contributor's note on "Upload content" says an upload token still uploads through the API; `spec.md` records the
  decision verbatim; UISPEC S26 and 7.1, DEVSPEC 16 and the mock paragraph, PRD R-18, CHANGELOG and the fragments
  follow. Tests: `UploadCards.spec.tsx`.
- [X] T009 (C) A contributor sees a pending draft's file as well as its words (the API now serves it to any
  signed-in caller, FR-006), and the mock gives a contributor the file while refusing review; DEVSPEC 13. Tests:
  `AssetMediaDrafts.spec.tsx`, mock `library.spec.ts`.
- [X] T010 (browser check) The library list marks an item with a draft waiting ("Draft waiting" badge, describing the
  row's button) and the filter bar's "Drafts" select finds them (`mediaDrafts` in the URL and the request); client,
  decoder (0 from an older API), contract snapshot and mock in step; UISPEC S10, DEVSPEC 13, PRD R-57, TESTSPEC.
  Tests: `AssetTable.spec.tsx` (with axe), `AssetFilterBar.spec.tsx`, `LibraryPage.spec.tsx`,
  `LibraryPage.keyboard.spec.tsx`, `libraryParams.spec.ts`, `http/library.spec.ts`, `http/libraryDto.spec.ts`, mock
  `library.spec.ts`.
- [X] T011 (browser check) Each Accept and Discard is named for the draft and the item ("Accept the recording of
  map", "Discard the picture of c"; "Accepting …" while busy), the visible text staying short; UISPEC S10. Tests:
  `AssetMediaDrafts.spec.tsx`.
