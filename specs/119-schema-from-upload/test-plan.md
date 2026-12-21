# Test Plan: Schema read from an uploaded game (web)

**Feature**: `specs/119-schema-from-upload/` | **Branch**: `119-schema-from-upload-web` | **Date**: 2026-12-21
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (CI's full run on the pull request pending)

## 1. Scope

### In scope

- US1 the engine upload's schema note; US2 the proposal on the schema builder (open, save then dismiss, dismiss);
  US3 the mock's answers (no schema file in uploads, proposals per app, seeded one).

### Out of scope

- Reading `content-schema.json` from the ZIP and its limits (the API's part tests them); the versions page.

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behaviour (components) | Jest + React Testing Library + user-event + jest-axe | `SchemaBuilderPage.spec.tsx`, `UploadCards.spec.tsx` |
| Domain words | Jest | `upload/model/uploadRules.spec.ts` |
| Client decoding | Jest + `fakeFetch` | `http/uploads.spec.ts`, `http/schemas.spec.ts`, `http/createHttpApi.spec.ts`, `contractFixtures.spec.ts` |
| Mock rules | Jest | mock `schemas.spec.ts`, `createMockApi.spec.ts` |
| Static analysis | `tsc -b`, oxlint | `npm run typecheck`, `npm run lint` |

**Environments**: Node 22 in `node:22-bookworm-slim` (Docker), jsdom.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Status |
| --- | --- | --- | --- |
| US1.1 | Proposed: note and "Open the proposal" | `uploadRules.spec.ts` → "says a proposed schema waits for an admin …"; `UploadCards.spec.tsx` → "keeps a note that the schema was proposed …" | ✅ |
| US1.2 | Unchanged: revision and "Schema versions" | `uploadRules.spec.ts` → "names the revision a matching file equals …" | ✅ |
| US1.3 | Unlinked | `uploadRules.spec.ts` → "says a file for an engine without a schema app was not kept" | ✅ |
| US1.4 | Invalid or error: alert with the reason | `uploadRules.spec.ts` → "says why a file was not used or not kept"; `UploadCards.spec.tsx` → "says why a schema file was not used" | ✅ |
| US1.5 | None or absent: nothing | `uploadRules.spec.ts` → "says nothing when the ZIP has no schema file …"; `http/uploads.spec.ts` → the first engine case (`schema: null`) | ✅ |
| US2.1 | The note names the proposal | `SchemaBuilderPage.spec.tsx` → "names the proposal and offers to open or dismiss it …" | ✅ |
| US2.2, US2.3 | Open, save as an upload import, then dismiss | `SchemaBuilderPage.spec.tsx` → "opens the proposal in the builder, saves it as an upload import, then dismisses it" | ✅ |
| US2.3 | A failed dismissal after the save | `SchemaBuilderPage.spec.tsx` → "says when the saved proposal could not be dismissed, keeping the note" | ✅ |
| US2.4 | Dismiss after confirming; cancel; refusal | `SchemaBuilderPage.spec.tsx` → "dismisses the proposal after confirming …", "says why a dismissal was refused" | ✅ |
| US2.5 | No proposal, or an unreadable one | `SchemaBuilderPage.spec.tsx` → "names the proposal …" (the failing read); `http/schemas.spec.ts` → "reads a 404 as no proposal …" | ✅ |
| US3.1 | Uploads answer no schema file | mock `createMockApi.spec.ts` → engine and core upload cases | ✅ |
| US3.2 | Proposals per app, roles, 404s, seed | mock `schemas.spec.ts` → the three proposal cases | ✅ |
| SC-002 | axe with the note | `SchemaBuilderPage.spec.tsx` → "has no accessibility violations" (FTM carries the seeded proposal) | ✅ |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| Unknown schema outcome refused | `http/uploads.spec.ts` → "refuses a schema outcome it does not know" | ✅ |
| A 500 on the proposal read passes on | `http/schemas.spec.ts` → "reads a 404 as no proposal, and passes on any other failure" | ✅ |
| Editors cannot dismiss (mock 403) | mock `schemas.spec.ts` → "lets admins dismiss it …" | ✅ |

## 5. Manual & Exploratory Checklist

- [ ] On the mock as an admin, `/apps/<Feed The Monster>/schema`: the note shows; open, save, the note goes
- [ ] Keyboard: Dismiss opens the confirmation; Escape cancels and returns focus
- [ ] Against the API branch: an engine ZIP with `content-schema.json` shows "Open the proposal"

## 6. Results

Fast mode at every task commit (lint, typecheck, the touched folders' specs and the five whole-tree specs); the last
runs: `src/shared/api` + `src/test` + `src/features/apps` 111 suites, 3904 passed (T002); `src/features/apps` +
`src/test` 45 suites, 2868 passed (T004); `src/features/upload` + `src/test` 11 suites, 2506 passed (T003). The full run
(`npm run verify` with coverage, build and size) is CI's `verify` on the pull request, not run locally.

## 7. Known Gaps & Risks

- The contract snapshot comes from the API's unmerged branch `119-schema-from-upload`: release the API part first or
  together (the web part reads an absent `schema` and a 404 proposal as none, so it is safe alone).
- `npm run specs:check` reports the TESTSPEC's section 3 counts until `npm run specs:stamp` at merge time.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | agent | 2026-12-21 | Ready for review |
| Reviewer | | | |
