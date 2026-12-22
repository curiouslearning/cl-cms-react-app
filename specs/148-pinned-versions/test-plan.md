# Test Plan: The web app says what the next Publish ships: the pinned versions

**Feature**: `specs/148-pinned-versions/` | **Branch**: `148-pinned-versions` | **Date**: 2026-12-22
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: the upload message (engine, core content, language pack) says a new version waits for a manifest's pin.
- US2: Content versions names the manifests that pin each version ("Pinned by …"), nothing on the others.
- US3: the Activity library's versions table marks no version "Next Publish".
- US4: the client decodes `pinnedBy` on content items.
- US5: the mock gives `pinnedBy` from its manifests, never pins a new upload, and publishes the language manifests'
  pins.

### Out of scope

- The API (unchanged; its `pinnedBy` and Publish rule since its Git Issue #121 are its own tests').
- Moving a pin (Git Issue #123's Manifests page, already tested there).
- #150, #151, #152; the contract snapshot (from the API).

## 2. Test Approach

| Level                 | Tooling                                         | Location                                                     |
| --------------------- | ----------------------------------------------- | ------------------------------------------------------------ |
| Behavior (component)  | Jest + React Testing Library + user-event + jest-axe | `UploadCards.spec.tsx`, `InventoryPage.spec.tsx`, `ActivityLibraryPage.spec.tsx` |
| Domain logic          | Jest (pure `model/` functions)                  | `src/features/inventory/model/pinnedBy.spec.ts`              |
| Client and mock       | Jest; the contract snapshot; the mock API       | `src/shared/api/http/dto.spec.ts`, `src/test/contractFixtures.spec.ts`, mock `gameManifests.spec.ts`, `revisions.spec.ts`, `createMockApi.spec.ts` |
| App flows over HTTP   | Jest with `fakeFetch`                           | `src/app/App.spec.tsx` (uploads wait for the message's first sentence) |
| Static analysis       | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`                          |
| Manual / exploratory  | Not done (see §5)                               | n/a                                                          |

**Environments**: Node 22 in Docker (`node:22-bookworm-slim`, Docker Engine under WSL 2), jsdom (automated). No browser run.

## 3. Traceability Matrix

| Story | Acceptance criterion (Given/When/Then) | Spec file → test name | Target file | Status |
| ----- | -------------------------------------- | --------------------- | ----------- | ------ |
| US1.1 | An engine upload → "Engine uploaded (v<n>). Publish doesn't ship it until a manifest pins it: …" | `UploadCards.spec.tsx` → "initializes a reserved engine with its first upload" | `UploadCards.tsx` | ✅ Pass |
| US1.2 | A core upload → the same with "Core content" | `UploadCards.spec.tsx` → "uploads core content for a reserved core" | `UploadCards.tsx` | ✅ Pass |
| US1.3 | A language pack → "… until <language>'s manifest pins it: …" (the name from the answer, else the languages list) | `UploadCards.spec.tsx` → "uploads a language pack with an icon, and needs a language"; "names the language from the languages list when the upload's answer has no name for it (Git Issue 148, review)" | `UploadCards.tsx` | ✅ Pass |
| US1.4 | No message says "goes live" | the three above (exact text) and "initializes a reserved engine …" (no "goes live" on the page) | `UploadCards.tsx` | ✅ Pass |
| US2.1 | A pinned version → a neutral "Pinned by <names>", tooltip with every name, no "goes live" | `InventoryPage.spec.tsx` → "names the manifests that pin a version, with every one in the tooltip, and marks nothing on a version none pins"; "lists engine runtimes, then cores with their packs, with version and size"; `ItemLine.spec.tsx` → "shows "Pinned by" in the neutral grey tone, not green: …" | `ItemLine.tsx`, `model/pinnedBy.ts` | ✅ Pass |
| US2.2 | A version no manifest pins → no badge, whichever is newest | same first case; "marks the version a manifest pins, not the newest (US2.2)" | `ItemLine.tsx` | ✅ Pass |
| US2.3 | More than three → three names and "and <n> more", every name in the tooltip, on hover and keyboard focus, and as the badge's description | `model/pinnedBy.spec.ts` → "names %j: the first three, then how many more, and every one in the tooltip" (5 rows); `InventoryPage.spec.tsx` → "shows every manifest of a badge that names only three in a tooltip on hover and keyboard focus, and as its description (review)" | `model/pinnedBy.ts`, `ItemLine.tsx` | ✅ Pass |
| US2.4 | After a delete no badge moves, nor appears on the version left | `InventoryPage.spec.tsx` → "deletes a version that is not live after one confirmation (scenario 2)", "explains a live version and deletes it with "Delete anyway", …", "marks nothing on the version left when the newest is deleted and no manifest pins the other (Git Issue 148, US2.4, review)" | `InventoryPage.tsx` | ✅ Pass |
| US3.1 | A versions table has no "Next Publish" chip | `ActivityLibraryPage.spec.tsx` → "lists every engine version, newest first, and marks none as what the next Publish uses (Git Issue 148, US3)" | `VersionsTable.tsx` | ✅ Pass |
| US3.2 | A language tier's app still says whether the next Publish ships it | `ActivityLibraryPage.spec.tsx`, existing cases reading "Next PublishShips it" and "Next PublishDoesn’t ship it" | `LanguageDetail.tsx` (unchanged) | ✅ Pass |
| US4.1 | `pinnedBy` decoded in order | `http/dto.spec.ts` → "reads the manifests that pin a content version, in the order sent (Git Issue 148)" | `http/dto.ts` | ✅ Pass |
| US4.2 | Absent → none | `http/dto.spec.ts` → "reads engines and content items" (`pinnedBy: []`) | `http/dto.ts` | ✅ Pass |
| US4.3 | Malformed → refused | `http/dto.spec.ts` → "rejects a content item whose pinning manifests are not a list", "rejects a content item with a pinning manifest without its language" | `http/dto.ts` | ✅ Pass |
| US5.1 | The mock's versions carry `pinnedBy` in the API's order, none when unpinned | mock `gameManifests.spec.ts` → "lists each version's manifests in the API's order …", "follows a moved pin" | mock `db.ts`, `catalog.ts` | ✅ Pass |
| US5.2 | An upload changes no manifest | mock `gameManifests.spec.ts` → "pins nothing to a new upload, made before the first manifest read or after it, …" | mock `catalog.ts` | ✅ Pass |
| US5.3 | Publish ships the language manifests' pins; the live versions are those pins; the preview by the same rule | mock `revisions.spec.ts` → "makes live the versions the language manifests pin, not the newest: …", "ships no game that is switched off or has a problem (Git Issue 148)", "previews the changes against the live revision …"; `createMockApi.spec.ts` → "makes the pinned versions live on publish; one the live revision ships stays live after its pin moves (Git Issue 148)" | mock `revisions.ts`, `gameManifests.ts` | ✅ Pass |

## 4. Edge Cases & Negative Tests

- A malformed `pinnedBy` (not a list; a manifest without its language) is refused (US4.3).
- An upload made before any manifest read is still not pinned (US5.2).
- A version the live revision ships stays live (refused as live on delete) after its pin moves away (US5.3).
- A game switched off, or with a problem (no icon), is not shipped by the mock's Publish (US5.3).
- Two manifests with one name read alike on the badge, as in the delete refusal (Bernhard's decision, spec Edge Cases;
  not tested: it is how names are shown, with no rule of its own).

## 5. Manual & Exploratory Checklist

- Not done: no browser run, no run against the real API, no screen reader. The badge that leaves names out is
  focusable with a tooltip on focus and the full list as its description (checked in jsdom only).

## 6. Results

### Full run

`CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size) and
`npm run specs:check -- --base origin/develop`, in the gate container (`node:22-bookworm-slim`, Docker Engine under
WSL 2, `git` installed, a fresh `node_modules`), on the branch's final head, all passing:

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | 0 warnings, 0 errors |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅      | 266 suites, 6107 tests, all passing |
| build       | ✅      | `tsc -b && vite build` |
| size        | ✅      | initial JS 138.58 kB gzip of 150 kB; the chunk graph sound |
| specs:check | ✅      | "spec documents: ok" |

### Coverage

`npm run test:coverage` (floor 80%): statements 94.48%, branches 87.19% to 87.21% 
(two runs of the same code differed by two branches in `src/features/apps/editor`, which this branch doesn't touch: `DocumentForm.tsx` lines 106 to 110 and `CollectionField.tsx` line 174 are covered or not by the tests' timing), functions 96.89%, lines 96.23%; `src/build/`
100%, 81.95%, 100%, 100%.

### Per commit

Fast mode at every commit (lint, typecheck, the touched folders' specs at two workers, the five whole-tree specs; the
documents' commits lint, `docs.spec.ts`, `indexHtml.spec.ts`, `architecture.spec.ts` and `specs:check`), each named in
its commit's `Gates (fast mode):` line. Red first: each task's new cases failed before its code (T001 4 of 99, T002 3,
T003 5 and the new model spec, T004 1, T005 3 of 85, T006 3 of 30, T012 the new cases); the review's test-only tasks
were checked against a mutant instead (T014, T015: each fails with its code taken out, then put back).

Review finding F4: T007's `Gates` line names `npm run specs:check`, which then reported only the TESTSPEC's section 3
counts, as it does until a TESTSPEC fragment exists (T010 added it; from T010 on it passes). Task commits are never
amended, so it is recorded here and in the pull request.

## 7. Known Gaps & Risks

- Not run in a browser or against the real API; the mock follows the API's spec 121 and its code at `a983467`.
- Tests: 14 blocks added (`http/dto.spec.ts` 1, mock `gameManifests.spec.ts` 3, `revisions.spec.ts` 2,
  `InventoryPage.spec.tsx` 4, `UploadCards.spec.tsx` 1, `ItemLine.spec.tsx` 1, `model/pinnedBy.spec.ts` 2), 7 removed
  (`InventoryPage.spec.tsx` 2 newest-version cases, `model/newestVersions.spec.ts` 5 with its module), several
  rewritten (the upload messages, the Activity library's versions, the Content versions delete cases, the mock's live
  versions and preview). Grep inventory 266 spec files, 2656 blocks (`develop`: 265, 2649).
- The independent review (no HIGH or MEDIUM; 4 LOW, 4 NIT) is answered by T012 to T018 and, for F4, above.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Claude (agent) | 2026-12-22 | Ready |
| Reviewer  |      |      |          |
