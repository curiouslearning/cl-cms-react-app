# Test Plan: AI pre-fill lands as a draft (web)

**Feature**: `specs/120-ai-prefill-draft/` | **Branch**: `120-ai-prefill-draft-web` | **Date**: 2026-12-21
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (CI's full run on the pull request pending)

## 1. Scope

### In scope

- US1 a content's pending drafts as a note, a shown draft as a read-only "Draft, not live" region, Accept and Discard
  for editors with their refusals; US2 the contents table's draft mark; US3 drafts named in the version history; US4 the
  mock's draft rules and seeded draft; the client's draft fields, `?draft=true`, accept and discard. The rework after
  review (T014 to T021): proposed documents (`proposed`, `?proposed=true`, listed, marked, reviewed), the mock's drafts
  kept apart from its versions, no "Create version from this" on a draft, the focus after a review, wrapping.

### Out of scope

- The API's own rules (who makes a draft, the bearer refusals, supersede, the migration): the API branch
  `120-ai-prefill-draft` tests them. A list of every draft across apps, editing a draft in place, the audit log.

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behaviour (components) | Jest + React Testing Library + user-event + jest-axe | `versions/DraftReview.spec.tsx`, `ContentFormPage.spec.tsx`, `ContentsTable.spec.tsx`, `ContentVersionHistory.spec.tsx` |
| Domain words and addresses | Jest | `model/drafts.spec.ts`, `model/appRules.spec.ts` |
| Client decoding | Jest + `fakeFetch` | `http/dto.spec.ts`, `http/apps.spec.ts`, `http/createHttpApi.spec.ts`, `contractFixtures.spec.ts` |
| Mock rules | Jest | mock `contentVersions.spec.ts`, `seedApps.spec.ts`, `apps.spec.ts` |
| Static analysis | `tsc -b`, oxlint | `npm run typecheck`, `npm run lint` |

**Environments**: Node 22 in `node:22-bookworm-slim` (Docker), jsdom.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Status |
| --- | --- | --- | --- |
| US1.1 | The note names revision, author, time, not served | `DraftReview.spec.tsx` → "notes the pending drafts on the live version, each with "View draft"" | ✅ |
| US1.2 | View draft: read only, the banner, no Save | `ContentFormPage.spec.tsx` → "opens a pending draft read only from the note, with no Save and no schema switcher" | ✅ |
| US1.3 | Accept: toast, the live version | `DraftReview.spec.tsx` → "marks a shown draft "Draft, not live" and accepts it for an editor"; `ContentFormPage.spec.tsx` → "shows the accepted draft as the live version, with no draft left" | ✅ |
| US1.4 | Discard after a confirmation; Cancel changes nothing | `DraftReview.spec.tsx` → "discards a draft only after the confirmation; Cancel changes nothing"; `ContentFormPage.spec.tsx` → "reloads the live version after a discard from the note’s page" | ✅ |
| US1.5 | 422 problems; 409 with Reload | `DraftReview.spec.tsx` → "lists the problems of a refused accept (422) and offers "Reload" …" | ✅ |
| US1.6 | Contributors: no review | `DraftReview.spec.tsx` → "offers a contributor no review, and a draft without a live version no way back" | ✅ |
| US1.7 | A document an AI client proposed: listed, opened on its draft, a content once accepted, gone once discarded | mock `contentVersions.spec.ts` → "keeps a proposed document out of the contents …", "makes a proposed document a content when its draft is accepted …"; `ContentsTable.spec.tsx` → "lists a document an AI client proposed …"; `ContentFormPage.spec.tsx` → "reviews a proposed document …" | ✅ |
| Second review | A proposed document whose name a person's document took: the mock's 409 `CONFLICT`, nothing changed, and the banner saying why; "Reload" on its own callback, showing a proposed document's newer draft; axe over the whole content page with a draft shown; an app's delete taking its proposed documents | mock `contentVersions.spec.ts` → "refuses a proposed document’s accept once a person’s document took its name …"; `DraftReview.spec.tsx` → "says why a proposed document can’t be accepted …", the 409 case's `onReload`; `ContentFormPage.spec.tsx` → "reloads a proposed document’s address after a 409 …", "passes axe on the whole page with a draft shown"; mock `apps.spec.ts` → "deletes an app whose only documents are proposed ones …" | ✅ |
| FR-010 | No "Create version from this" on a draft | `ContentVersionHistory.spec.tsx` → "offers no "Create version from this" on a pending draft …" | ✅ |
| Review | Focus after Cancel, accept and discard; wrapping; axe over the whole page | `ContentFormPage.spec.tsx` → "moves focus to the content’s title …"; `DraftReview.spec.tsx` → "lets the banner and the note wrap at any width …", the confirmation's `axe(document.body)` | ✅ |
| US2.1 | The table's badge | `ContentsTable.spec.tsx` → "marks a content with an AI client’s pending draft, and only that one" | ✅ |
| US3 | The history's draft words | `drafts.spec.ts` → "names each draft status …", "says how each version was made …"; `ContentVersionHistory.spec.tsx` → "names an AI client’s drafts by their status, and the version accepted from one" | ✅ |
| US4 | The mock as the API | mock `contentVersions.spec.ts` → the six "mock drafts, as the API" cases; `seedApps.spec.ts` → the seeded draft | ✅ |
| FR-001 | Defaults for an older API | `dto.spec.ts` → "reads a content's pending drafts and a version's draft status, as none from an API without drafts" | ✅ |
| FR-002 | The calls | `http/apps.spec.ts` → "reads the pending draft with ?draft=true, and accepts or discards one …"; `createHttpApi.spec.ts` → the two new members | ✅ |
| SC-003 | axe on the note, the region and the confirmation | `DraftReview.spec.tsx` (three `axe` checks) | ✅ |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| No pending draft at a draft address | `ContentFormPage.spec.tsx` → "says a draft address without a pending draft has no draft waiting" | ✅ |
| A draft no longer pending (409) on accept or discard | mock `contentVersions.spec.ts` → "accepts a pending draft …; 409 once reviewed, 404 unknown"; `DraftReview.spec.tsx` (409 case) | ✅ |
| A draft that no longer validates | mock `contentVersions.spec.ts` → "checks a draft again on accept: 422 CONTENT_INVALID changes nothing" | ✅ |
| A pending draft never counts for readiness or usage | mock `contentVersions.spec.ts` (drafts live in `contentDrafts`, apart from the versions the counts read) | ✅ |
| Another app's proposed document | mock `contentVersions.spec.ts` → neither listed nor read (T019) | ✅ |
| Drafts never count for a schema version or an activation | mock `contentVersions.spec.ts` → "counts no draft for a schema version: a draft for revision 2 neither counts nor unblocks activating it" (T012) | ✅ |
| An unknown draft status | `dto.spec.ts` → refused at `$.version.draftStatus` | ✅ |

## 5. Manual & Exploratory Checklist

- [ ] Layout at 360, 768, 1024 and 1440 px: the note and the region wrap, no sideways page scroll
- [ ] Keyboard: View draft, Accept, Discard and its confirmation, Back to the live version
- [ ] The region's warning border readable in light and dark
- [ ] Against the API branch: a draft written with an MCP token appears, is accepted, and the public URL serves it

## 6. Results

Fast mode at every task commit (lint, typecheck, the touched folders' specs and the five whole-tree specs); the runs:
`src/shared/api` + `src/test` 73 suites, 3500 passed (T002); `src/features/apps/model` 17 suites, 2500 passed (T003);
`src/features/apps/versions` 11 suites, 2455 passed (T007); `src/features/apps/components` 16 suites, 2590 passed
(T006); `src/shared/api/mock` 33 suites, 2813 passed (T012, seen failing with the rule taken out); see each commit's
`Gates` line. Before the split, one run
over `src/shared/api src/test src/features/apps` and the five whole-tree specs found the failures fixed in T001, T002
and T004. `npm run specs:check -- --base origin/develop` ok. The rework: `src/shared/api` + `src/test` 73 suites, 3516 passed
(T014); `src/shared/api` + `src/features/apps` 111 suites, 3876 passed (T015, T019); `src/features/apps` 45 suites,
2841 and 2843 passed (T016, T017), each with the five whole-tree specs. The second review (T022 to T026): five
blocks added, none removed; `src/features/apps` 40 suites, 423 passed (T023), `src/shared/api/mock` 28 suites, 394
passed (T025), each with the five whole-tree specs (2422 passed); lint with no warning from T026. The full run (`npm run verify` with coverage, build and
size) is CI's `verify` on the pull request, not run locally.

## 7. Known Gaps & Risks

- The contract snapshot comes from the API's unmerged branch `120-ai-prefill-draft`: the API part releases first.
- The mock has no bearer caller, so it never makes a draft from a write; the seed and tests add them.
- A proposed document is gone after its draft is discarded; nothing of it stays to show.
- Released together with the API, API first: the web app on `develop` never lists or opens a proposed document, but
  its history shows a pending draft as superseded with "Create version from this".

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | agent | 2026-12-21 | Ready for review |
| Reviewer | | | |
