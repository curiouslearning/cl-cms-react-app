---

description: "Tasks for spec 120, AI pre-fill lands as a draft (web)"
---

# Tasks: AI pre-fill lands as a draft, web (Git Issue #120)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Prerequisites**: branch `120-ai-prefill-draft-web` from `origin/develop`; the API contract of branch
`120-ai-prefill-draft` (`docs/openapi.yaml`, read only).

**Tests**: MANDATORY (Constitution III). Each task's `it(...)` cases are written first, run and seen failing, then
pass on the task's tree.

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(120-ai-prefill-draft): <TaskID> <summary>`,
  body `Spec: specs/120-ai-prefill-draft/tasks.md#<TaskID>`, `Refs curiouslearning/cl-cms-express-api#120` and
  `Gates (fast mode): …`.
- Fast mode: lint, typecheck, the touched folders' specs (`npx jest --maxWorkers=2 <folder>`) and, for any change under
  `src/`, the five whole-tree specs.
- Source comments say "Git Issue 120", never "#" and the number.

## Phase 1: Foundational (client and mock)

- [X] T001 Decode drafts: `DraftStatus`, `DRAFT_STATUSES`, `DraftContentVersion`, `drafts` on `ContentSummary`,
  `draftStatus`/`reviewedBy`/`reviewedAt` and the `accepted` source on `ContentVersionSummary` (with defaults for an
  older API); the contract snapshot refreshed from the API branch and the fixtures given the new fields; the mock's
  summaries carry the fields (no draft yet). Tests: `http/dto.spec.ts`, `http/apps.spec.ts`, `contractFixtures.spec.ts`.
- [X] T002 [US4] The draft calls, over HTTP and in the mock (one commit, as `AppContentsApi` gains them):
  `appContents.get(…, { draft })`, `acceptDraft`, `discardDraft`; the mock's records' draft fields, drafts never live
  or served, `drafts` on a summary, the draft read, accept (re-checked, a live version `accepted`) and discard, 409 for
  a version that is not a pending draft, one seeded pending draft. Tests: `http/apps.spec.ts`,
  `mock/contentVersions.spec.ts`, `mock/seedApps.spec.ts`.

## Phase 2: User Story 1 - See a draft, accept or discard it (P1)

- [X] T003 [US1] [US3] The words: `model/drafts.ts` (the note's line, the banner, the history's words per status and
  for the `accepted` source). Tests: `model/drafts.spec.ts`.
- [X] T004 [US1] `versions/DraftReview.tsx`: the note listing the pending drafts with "View draft", and the banner on a
  shown draft with "Accept draft", "Discard draft" (confirmation) and "Back to the live version", editors only for the
  two reviews; refusals (422 issues, 409 with "Reload"). Tests: `versions/DraftReview.spec.tsx` (with axe).
- [X] T005 [US1] The content page: `?draft=true` loads the draft, the form is read only on a draft, the note and banner
  are composed, a review reloads the page or opens the live version. Tests: `components/ContentFormPage.spec.tsx`.

## Phase 3: User Stories 2 and 3

- [X] T006 [US2] The contents table's badge for a document with pending drafts. Tests:
  `components/ContentsTable.spec.tsx`.
- [X] T007 [US3] The version history names drafts and the `accepted` source. Tests:
  `versions/ContentVersionHistory.spec.tsx`.

- [X] T012 [US4] A draft does not count for a schema version: a pending draft for revision 2 neither counts as
  a content of that version nor unblocks its activation (a test missing from T002, found while writing the test
  plan). Tests: `mock/contentVersions.spec.ts`.

## Phase 4: Living documents

- [X] T008 UISPEC: S14 (the badge), S19 (the note, the banner, Accept and Discard); fragment `120-uispec.md`.
- [X] T009 TESTSPEC: the new and changed specs; fragment `120-testspec.md`.
- [X] T010 PRD: R-56 delivered by the web app; fragment `120-prd.md`.
- [X] T013 DEVSPEC: the client's new calls and the mock's draft rules; fragment `120-devspec.md` (split from T010:
  one commit per document).
- [X] T011 `CHANGELOG.md` and `test-plan.md`.

## Phase 5: Rework after review (decision of 21 Dec 2026: drafts in their own table on the API)

- [X] T014 [G] The client follows the API: `proposed` on `ContentSummary` (default false for an older API),
  `appContents.list(…, { proposed })` sending `proposed=true`; the contract snapshot refreshed from the API branch
  and the fixtures given `proposed`. Tests: `http/dto.spec.ts`, `http/apps.spec.ts`, `contractFixtures.spec.ts`.
- [X] T015 [G] The mock keeps drafts apart from its versions (`db.contentDrafts`), one pending per document and
  revision, no draft shown by default, and proposed documents (listed with `proposed`, read as a draft, accepted into
  a content, discarded or deleted to nothing, counted nowhere); one seeded proposed document. Tests:
  `mock/contentVersions.spec.ts`, `mock/seedApps.spec.ts`.
- [X] T016 [G] The pages: the contents table lists proposed documents, marked and linked to their draft; a proposed
  document's page goes back to the app after a discard; a pending draft's history entry has no "Create version from
  this". Tests: `ContentsTable.spec.tsx`, `ContentFormPage.spec.tsx`, `ContentVersionHistory.spec.tsx`.
- [X] T017 [F] Review tests: axe on the whole page with the Discard confirmation open; focus after Cancel, Accept
  and Discard on an element that exists; the banner and the "Draft waiting for review" mark wrap. Tests:
  `DraftReview.spec.tsx`, `ContentsTable.spec.tsx`.
- [X] T019 The mock's proposed document belongs to its app: a proposed draft carries `appId`, so another app neither
  lists nor reads it (T015 listed the preview seed's in every app, found by the contents table's specs in T016).
- [X] T018 DEVSPEC for the rework (body and fragment `120-devspec.md`).
- [X] T020 UISPEC for the rework (body and fragment `120-uispec.md`).
- [X] T021 TESTSPEC for the rework (body and fragment `120-testspec.md`), `test-plan.md`, `CHANGELOG.md`.

## Phase 6: Second review (22 Dec 2026, APPROVE WITH NITS)

One medium and five low findings, and a lint warning; one task and commit each, tests first.

- [X] T022 [M1] A person's document may take a proposed document's name: the mock's accept of the proposal answers
  the API's 409 `CONFLICT` and changes nothing, and the draft banner says plainly why (another document in this
  language now has the name; discard this proposal) instead of "no longer waiting". Tests:
  `mock/contentVersions.spec.ts`, `versions/DraftReview.spec.tsx`.
- [X] T023 [L2] "Reload" after a 409 has its own callback: on a proposed document the page loads its draft address
  again and shows the newer draft, instead of opening the app's page as after a discard; on a content it shows the
  live version as before. Tests: `versions/DraftReview.spec.tsx`, `components/ContentFormPage.spec.tsx`.
- [X] T024 [L3] One page-level axe test of `ContentFormPage` with a draft shown (`?draft=true`, the whole page with
  the `region` rule on). Tests: `components/ContentFormPage.spec.tsx`.
- [X] T025 [L5] The mock follows the API: deleting an app whose only documents are proposed ones deletes their
  drafts with it (a proposal never blocks a person). Tests: `mock/apps.spec.ts`.
- [X] T026 [L7] The one lint warning (`react(refs)`: a ref read during render, `ContentFormPage.tsx`, added by T017):
  "focus the title after a review" is state, not a ref. No behaviour change; the focus tests of T017 hold.
- [X] T027 UISPEC for the second review: S19's refused review (a proposed document whose name was taken; "Reload"
  showing a proposed document's newer draft); fragment `120-uispec.md`.
- [X] T028 DEVSPEC for the second review: section 20.3 (the taken name on accept, "Reload") and the mock's rules (409
  on a taken name, an app's delete deletes its proposed documents); fragment `120-devspec.md`.
- [X] T029 TESTSPEC for the second review (sections 14 and 25, their block counts by hand; fragment
  `120-testspec.md`), `test-plan.md`, `CHANGELOG.md`.
- [X] T030 Found in the browser: sample data showed no draft (the seed's `contentDrafts` was empty on Feed The Monster,
  and the mock has no bearer caller). The default seed now holds, as a token's writes are stored, a pending draft of
  "English – starter levels" for the active revision and a proposed "Swahili – proposed by AI" in the same app;
  `seedWithoutFtmDrafts()` serves the specs about a plain list or content. DEVSPEC and TESTSPEC fragments. Tests:
  `mock/seedApps.spec.ts`, `components/ContentsTable.spec.tsx`, `components/ContentFormPage.spec.tsx`.
- [X] T031 Found in the browser at 1024 px: the app page scrolled sideways on the seeded proposed row. `VisuallyHidden`
  (`src/shared/ui/layout.tsx`) had `width: 1, height: 1`, which MUI `sx` reads as 100%, so the hidden description of
  a disabled Launch was as wide as the page (the same old overflow on the language Apps tab's "App order" status). Now
  `'1px'`, `'1px'` and `m: '-1px'`. TESTSPEC fragment. Tests: `src/shared/ui/layout.spec.tsx`.
- [X] T032 After merging `develop`: #150 fixed `VisuallyHidden` the same way (`VISUALLY_HIDDEN`, 1 px by 1 px, in
  `src/shared/ui/visually-hidden.ts`), and the merge took its implementation. Its test ("draws hidden text 1 px by 1 px")
  stays; this branch's duplicate from T031 goes, with its TESTSPEC fragment line (section 15: `layout` 4,
  `src/shared/ui/` 130 blocks). One block removed.
