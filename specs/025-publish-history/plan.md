# Implementation Plan: Publish page: preview, history and rollback

**Branch**: `claude/clt-222-publish-history-b010e9` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/025-publish-history/spec.md`; API contract
[contracts/revisions-api.md](contracts/revisions-api.md) (API spec 036, CLT-220, PR #28 branch `clt-220`).

## Summary

Add three parts to the spec 021 Publish page: a **Preview** card (`GET /api/revisions/preview`) that lists changes by
language and then the problems, and drives Publish ("Nothing to publish", counts in the confirm); a **rollback banner**
and "Rollback of revision N" on the live revision (`rollbackOf`); and a **History** card (`GET /api/revisions`, paged)
with "Roll back to this" (`POST /api/revisions/{number}/rollback`) for editors on older published revisions. The client
gets four calls and `rollbackOf`; the mock computes a simple preview from its data and can be given any preview or
refusal. Everything new lives in new files; spec 021's files change only where the page wires the new parts in.

## Technical Context

**Language/Version**: TypeScript 5 (strict, the flags in Constitution I), React 19

**Primary Dependencies**: MUI 9, react-router 7. No new dependency.

**Storage**: N/A (the API owns revisions; the mock keeps them in memory)

**Testing**: Jest + jsdom, React Testing Library, `user-event`, `jest-axe`; `fakeFetch` for the HTTP client

**Target Platform**: evergreen browsers (the CMS web app)

**Project Type**: web front end (single project)

**Performance Goals**: no start-up cost: everything new loads with the lazy Publish page chunk

**Constraints**: rollback is sent without a body and without `Authorization` (session cookie only, as publish); the
page never says "did not change" when files were written (spec 021 AC3 rule, reused); a response from before an action
never replaces a newer one

**Scale/Scope**: one page, four endpoints, one mock namespace extended

**Gates (temporary fast mode, agreed by George for this card)**: before each task commit, `npm run typecheck`,
`npx oxlint <changed files>` and targeted `npx jest` (`src/features/publish`; `src/shared/api` when the client or mock
changes; `src/app/a11y.spec.tsx` and `src/app/App.spec.tsx` when routes or pages change). The full `npm run verify`
runs in CI on the PR. Each commit body says so.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check |
| --- | --- |
| I. Strict types | New types and decoders in `types.ts` / `http/revisions.ts`; rollback refusals read by a typed reader (`readRollbackError`) narrowing `unknown`; outcomes are discriminated unions with `never` checks. ✅ |
| II. Feature architecture | UI in `src/features/publish/` (new components and pure `model/` files); client in `src/shared/api/{http,mock}`. `index.ts` unchanged (the page is already lazy). ✅ |
| III. Colocated behaviour tests | New `PublishHistory.spec.tsx` (page), `previewWords.spec.ts`, `rollbackOutcome.spec.ts`, plus cases in `revisionErrors.spec.ts`, `http/revisions.spec.ts`, `mock/revisions.spec.ts`; tests first, seen failing. ✅ |
| IV. Green build | Fast-mode gates per commit (above), full `npm run verify` in CI before merge. Deviation agreed for this card only. ⚠️ (agreed) |
| V. MUI + theme | `SectionCard`, `Button`, `StatusChip`, `LocalTime`, `Muted`, `Code`, the shared confirm; theme colours only. ✅ |
| VI. Accessibility | Page is in `a11y.spec.tsx` for all roles; the new spec runs axe on preview, banner, history, confirm, success and refusal. Buttons are named with their revision ("Roll back to revision 1"); results go to the existing status / alert regions. ✅ |
| VII. Simplicity & performance | No polling; three `useAsync` reads; the page chunk stays lazy. ✅ |
| VIII. Spec-driven | This flow; one commit per task. ✅ |
| IX. Dependencies | None added. ✅ |

**Target folder**: `src/features/publish/` (new files only, apart from wiring in `PublishPage.tsx` and `LiveRevision.tsx`).

## Project Structure

### Documentation (this feature)

```text
specs/025-publish-history/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/revisions-api.md   # copied from the API (spec 036, branch clt-220)
├── checklists/requirements.md
└── test-plan.md                 # last task
```

### Source Code

```text
src/shared/api/
├── types.ts                 # + rollbackOf, warning langCode, RevisionPreview & co., RevisionList, RevisionDetail
├── CmsApi.ts                # + RevisionsApi.preview / list / get / rollback
├── revisionErrors.ts        # + readRollbackError (additive)
├── http/revisions.ts        # + four calls and decoders
├── http/createHttpApi.spec.ts  # + four rows, member counts
└── mock/revisions.ts        # + preview, list, get, rollback (+ db.ts, seed.ts, createMockApi.ts controls)
src/test/contractFixtures.ts # + rollbackOf on revisionJson, preview / list fixtures
src/features/publish/
├── model/previewWords.ts    # NEW: change, reason, pack and problem → plain words
├── model/rollbackOutcome.ts # NEW: rollback refusal → plain words, missing apps grouped (AC6)
└── components/
    ├── PublishPage.tsx      # wires preview, banner, history, rollback
    ├── LiveRevision.tsx     # + "Rollback of revision N"
    ├── RevisionPreview.tsx  # NEW: the Preview card body
    ├── RollbackBanner.tsx   # NEW: the AC4 warning
    ├── RevisionHistory.tsx  # NEW: the History card body, paging, "Roll back to this"
    ├── RollbackResult.tsx   # NEW: rollback success / refusal
    └── PublishHistory.spec.tsx  # NEW: page tests for this spec (spec 021's spec file stays as is)
```

**Structure Decision**: the existing feature folder and shared API layer. CLT-221 deletes the old delivery files
(`DeliveryBanner`, `DeliveryStatusProvider`, `deliveryModel`, `useDeliveryActions`); nothing new imports them.

## Design notes

- **Client**: `revisions.preview()`, `revisions.list({ limit, offset })`, `revisions.get(number, { json })` and
  `revisions.rollback(number)` (POST, no body). `rollbackOf` and a warning's `langCode` decode with a default of
  `null`, so the API before PR #28 still reads. Unknown change kinds, reasons and problem codes are kept as text where
  the UI can show them (forward-compatible), but the known values are typed.
- **Refusals**: `readRollbackError(error)` returns `ROLLBACK_TARGET_NOT_PUBLISHED` (with `state`),
  `ROLLBACK_TARGET_LIVE`, `NOT_FOUND`, or else `readPublishError`'s union. `describeRollbackFailure` reuses
  `describeFailure` for the shared codes and groups `MISSING_FILES` by (language, app) for AC6.
- **Page state**: three `useAsync` reads (live, preview, first history page); further history pages are appended in
  local state and dropped when the first page reloads. One action at a time: a shared in-flight ref and `busy` flag
  for Publish and every "Roll back to this". After an action, all three reads reload (I11); `useAsync` ignores stale
  answers.
- **Publish disabled**: `aria-disabled` and `aria-describedby` → the preview's "Nothing to publish" line (I2).
- **Mock**: each published revision keeps its apps (`{ langCode, appId, title }`) in `db.revisions.files`. Preview
  diffs the current apps (active languages, production language packs) with the live revision's: languages and apps
  added or dropped, drop reasons, titles. A control `setPreview(preview | null)` replaces the computed answer for
  richer cases (packs, fields, order, problems). Rollback checks the target as the API does, copies its apps and
  counts, sets `rollbackOf`, warns for restored inactive languages, and honours `failNextRevision` like publish.
  `failNextRevisionsRead` gains an optional target (`'live' | 'preview' | 'list'`).

## Complexity Tracking

| Deviation | Why | Simpler alternative rejected |
| --- | --- | --- |
| Fast-mode gates instead of `npm run verify` per commit | Agreed by George while seven CMS cards run in parallel; CI runs the full verify on the PR | Full verify per commit: ~8 min each under shared load |
