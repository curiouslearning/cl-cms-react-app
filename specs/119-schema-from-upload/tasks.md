---

description: "Tasks for spec 119, schema read from an uploaded game (web)"
---

# Tasks: Schema read from an uploaded game, web (Git Issue #119)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: MANDATORY (Constitution III). Each task's `it(...)` cases are written first, run and seen failing, then
pass on the task's tree.

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(119-schema-from-upload): <TaskID>
  <summary>`, body `Spec: specs/119-schema-from-upload/tasks.md#<TaskID>`, `Refs
  curiouslearning/cl-cms-express-api#119` and `Gates (fast mode): …`.
- Fast mode: lint, typecheck, the touched folders' specs and, for any change under `src/`, the five whole-tree specs.
- Source comments say "Git Issue 119", never "#" and the number.

## Phase 1: Foundational (client and mock)

- [X] T001 Decode the upload's schema notice: `SchemaUploadNotice` and `PackageUploadResult.schema` in `types.ts`,
  the decoder in `http/uploads.ts`; the contract snapshot refreshed from the API branch and the fixtures; the mock's
  engine upload answers `{outcome:'none'}`, book `null`. Tests: `http/uploads.spec.ts`, `contractFixtures.spec.ts`,
  the mock upload spec.
- [X] T002 `SchemasApi.proposal` and `dismissProposal`: HTTP (404 → null) and mock (records, roles, 404s, app delete,
  seed). Tests: `http/schemas.spec.ts`, `mock/schemas.spec.ts`, `contractFixtures.spec.ts`.

## Phase 2: User Story 1 - The upload note (P1)

- [X] T003 [US1] `schemaOutcome` in `uploadRules.ts` and the note on the engine card. Tests: `uploadRules.spec.ts`,
  the upload card spec (wiring).

## Phase 3: User Story 2 - The proposal on the builder (P1)

- [X] T004 [US2] The builder's proposal note: open, save then dismiss, dismiss with confirmation, failures. Tests:
  `SchemaBuilderPage.spec.tsx`.

## Phase 4: Documents

- [X] T005 `docs/specs/UISPEC.md`: S16 (proposal note) and the upload section (schema note); fragment
  `docs/specs/changes/119-uispec.md`.
- [X] T006 `docs/specs/DEVSPEC.md`: 16 (schema notice), 20.2 (proposal), 27 (mock); fragment `119-devspec.md`.
- [X] T007 `docs/specs/TESTSPEC.md`: the counts of the touched spec files; fragment `119-testspec.md`.
- [X] T008 `CHANGELOG.md` entry and `test-plan.md`.

## Phase 5: Review findings (APPROVE WITH NITS: two medium, six low)

- [X] T009 Fix T002 and T004 (review, medium): dismissing names the proposal the admin opened,
  `schemas.dismissProposal(appId, contentItemId)` sends `?contentItemId=`; on 409 `SCHEMA_PROPOSAL_REPLACED`
  (`proposalReplacedOf` in `schemaErrors.ts`) the builder drops nothing, reads the newer proposal, shows it and says a
  newer one arrived, after Dismiss and after a save. The mock answers the same 409; the contract snapshot refreshed from
  the API branch (`bfa8d42d`). Tests: `http/schemas.spec.ts`, `createHttpApi.spec.ts`, mock `schemas.spec.ts`,
  `schemaErrors.spec.ts`, `SchemaBuilderPage.spec.tsx`. DEVSPEC 20.2 and 27, UISPEC S16, TESTSPEC 13, 14 and 25, with
  their fragments.
- [X] T010 Fix T003 (review, low): the upload's schema note links to the builder ("Open the proposal") for admins
  only; its text stays the same for every role (`schemaOutcome(notice, admin)`). Tests: `uploadRules.spec.ts` (both
  roles), `UploadCards.spec.tsx` (a non-admin sees no link). DEVSPEC 16 and UISPEC (upload page), with their fragments.
- [X] T011 (review, low; the issue asks to show the proposed schema on the app page) A read-only note on the app page
  for every role (version, engine, uploader, time), read again when the app's engine changes, with the builder link for
  admins only; `spec.md` records that the builder remains where a proposal is opened and saved (FR-006). Tests:
  `AppDetailPage.spec.tsx`. UISPEC S14, DEVSPEC 20.2 (also naming `SCHEMA_PROPOSAL_REPLACED` among the codes read, left
  out by T009), TESTSPEC 25, with their fragments.
- [X] T012 Fix T004 (review, low): an explicit `axe` check of the builder's proposal note and of the app page's note,
  and after Dismiss focus moves to the builder's heading (`tabIndex={-1}`), which stays when the note and its Dismiss
  button go. Tests: `SchemaBuilderPage.spec.tsx`, `AppDetailPage.spec.tsx`. UISPEC S16, TESTSPEC 25, with their
  fragments.
- [X] T013 (found in the browser) Date format: both proposal notes (app page and builder) print the upload time with the
  app's shared `LocalTime` (`2026-09-28 14:00`), not a US locale string. Tests: `AppDetailPage.spec.tsx`,
  `SchemaBuilderPage.spec.tsx` (the rendered time).
- [ ] T014 (found in the browser) The mock agrees with the API: Feed The Monster is seeded linked to the
  `feed-the-monster` engine, and the mock's proposal read answers none when the app's engine differs from the proposal's
  or the app is unlinked. Tests: mock `schemas.spec.ts` (unlink, re-link).

## Dependencies

T001 → T002 → T003 → T004 → T005 → T006 → T007 → T008 → T009 → T010 → T011 → T012 → T013 → T014 (one agent, shared files).
