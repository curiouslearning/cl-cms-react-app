---

description: "Tasks for spec 018, game asset requirements (front end)"
---

# Tasks: Game asset requirements (front end)

**Jira**: [CLT-129](https://curiouslearning.atlassian.net/browse/CLT-129)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/game-asset-requirements-contract.md](contracts/game-asset-requirements-contract.md), [quickstart.md](quickstart.md)

**Prerequisites**: branch `clt-129` from `main` (`53a0fa5`). The API side is spec 027 in `cl-cms-express-api`, on its
own `clt-129` branch.

**How this feature was built**: CLT-129 was built first, one piece at a time with the product owner, to find out what
the spec should say; this spec was written from that code. The implementation is therefore recorded as delivered
(T003), not redone task by task. The open tasks close the gaps the constitution asks for before merge (plan.md, "Gaps
to close before merge").

**Tests**: mandatory (constitution Principle III). T003 lists the specs the delivered code has; T004 and T007 add the
page, client and mock specs it lacks.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1 to US6)

One commit per task: its specs, its code and its `[X]`; `npm run verify` passes before each (in Docker:
`node:22-bookworm-slim`, repo mounted). Subject `<type>(018-game-asset-requirements): <TaskID> <summary>`, body
`Spec: specs/018-game-asset-requirements/tasks.md#<TaskID>`, trailer `Refs: CLT-129`. T003, the delivered
implementation, is one commit (plan.md, Complexity Tracking).

---

## Phase 1: Spec

- [X] T001 Spec artifacts: `specs/018-game-asset-requirements/` (spec, plan, research, data model, quickstart, contract,
  tasks, checklist), one `docs(018-game-asset-requirements)` commit (`9461d4e`).
- [X] T002 Fix T001: the plan and tasks record the CLT-129 code as delivered instead of a rebuild, and every spec file
  speaks of "the code" instead of "the POC". One `docs(018-game-asset-requirements)` commit.

---

## Phase 2: The delivered implementation (US1 to US6)

- [X] T003 Game asset requirements, as built for CLT-129 (FR-001 to FR-029; US1 to US6), one commit.
  - **Pages** `src/features/requirements/`: `index.ts`, `model/requirements.ts`, `components/RequirementsPage.tsx`,
    `components/RequirementVersionsPage.tsx`, `components/RequirementsBuilderPage.tsx`,
    `components/RequirementTables.tsx`.
  - **App**: `src/app/routes.tsx` (the builder behind `RequireRole` admin), `src/app/pages/lazyPages.ts`,
    `sectionLoaders.ts`; the "Asset requirements" button in `src/features/inventory/components/InventoryPage.tsx`.
  - **Upload**: `src/features/upload/model/uploadRules.ts`, `src/features/upload/components/UploadCards.tsx`.
  - **API client**: `src/shared/api/types.ts`, `CmsApi.ts`, `http/requirements.ts`, `http/uploads.ts`,
    `http/createHttpApi.ts`, `mock/requirements.ts`, `mock/catalog.ts`, `mock/createMockApi.ts`, `sessionGuard.ts`.
  - **Specs**: `model/requirements.spec.ts` (waiting version, origin labels, uploaded books), `uploadRules.spec.ts`
    and `UploadCards.spec.tsx` (the upload note), `http/uploads.spec.ts` (the upload notice), `createHttpApi.spec.ts`
    (the requirements routes), `createMockApi.spec.ts` (the mock's upload notice).
  - **Gates at the commit** (2026-11-18): lint, typecheck, 4,624 tests (the known `a11y.spec.tsx` timeout under load
    passes alone, 111 of 111), build, and size: 137.85 of 150 kB.

---

## Phase 3: Gaps to close before merge

- [ ] T004 [US1] [US2] [US3] Page specs (Principle III).
  - **Add**: `components/RequirementsPage.spec.tsx` (US1 scenarios 1 to 9, US6 scenario 5),
    `components/RequirementVersionsPage.spec.tsx` (US3 scenarios 1 to 6, US6 scenario 5) and
    `components/RequirementsBuilderPage.spec.tsx` (US2 scenarios 1 to 9, US4, US5) against the mock API, each
    acceptance scenario an `it(...)`; and the model's remaining functions in `model/requirements.spec.ts` (paths,
    descriptions, rule drafts).
- [ ] T005 Accessibility (Principle VI): the three routes in `src/app/a11y.spec.tsx` (the builder as an admin, the
  versions page with the activation dialog open), zero violations.
- [ ] T006 [P] Type guards instead of casts (Principle I), no behaviour change: the builder's selects narrow their value
  over the option lists, as the upload page does (`ORIENTATIONS.find`); the mock's import decodes its rules.
- [ ] T007 [P] Client and mock specs (FR-025, FR-027): `src/shared/api/http/requirements.spec.ts` (each call's route and
  body for a game and a book; unknown enum values refused; missing `allMustPass`, `replaces`, `note` and `measured`
  defaulted; `no-requirements` decoded) and the mock's requirements in `createMockApi.spec.ts` (activation rules, stale
  save, merge with `replaces`, `no-requirements`, unknown language and book).
- [ ] T008 Delivery: `CHANGELOG.md` under `## [Unreleased]` linking the spec folder; then
  `specs/018-game-asset-requirements/test-plan.md` from the template (every acceptance scenario, coverage, `verify`
  results); a final `npm run verify`.
- [ ] T009 QA verification: an independent QA agent checks every acceptance criterion against the code and the specs,
  and re-runs `npm run verify`. Findings become new tasks (T012 onwards), one commit each.

---

## Phase 4: Keeping up with `main`

- [X] T011 Fix T003: merge `main` (CLT-238, spec 019: a language pack upload requires its app icon) into `clt-129`, as
  one merge commit. Both changed the upload cards: `main` made the language pack card require the icon, and CLT-129
  added the requirements note to the engine and core cards. Only the imports overlapped (`UploadCards.tsx` and its
  spec); both changes are kept. (T010 was a docs commit, reverted in `bc4414f`.)

---

## Dependencies & Execution Order

- T001 → T002 → T003 → T004, T005, T006, T007 → T008 → T009.
- T011 (the merge with `main`) came after T003.
- T004 and T005 both read the pages, so T006 (which changes the builder) goes before or after them, not alongside.
