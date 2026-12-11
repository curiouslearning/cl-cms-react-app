---

description: "Tasks for spec 076, the web test gates and checks"
---

# Tasks: Web test gates and checks (Git Issue #76)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Prerequisites**: branch `issue-76` from the tip of `issue-44` (stacked)

**Tests**: MANDATORY (Constitution III). Each new check is written first and run red where it has something to
catch; checks of existing behaviour that pass on first run say so in their commit.

## Format: `[ID] [P?] [Story] Description`

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(web-test-gates): <TaskID> <summary>`,
  body `Spec: specs/076-web-test-gates/tasks.md#<TaskID>`.
- Fast mode (the user's instruction for this work): each code commit runs `npm run lint`, `npm run typecheck` and the
  spec files of the files it touches (`npx jest --maxWorkers=2 <paths>`), and says so in a `Gates (fast mode): …`
  body line. The steps of `npm run verify` run once, one after another, at the branch tip (T011).

## Phase 1: User Story 1 - coverage floor (P1)

- [X] T001 [US1] Coverage threshold: `src/app/gates.spec.ts` first (verify runs `npm run test:coverage`; the Jest
  config sets an 80% global floor for statements, branches, functions and lines; `collectCoverageFrom` leaves out
  spec files, `src/test/`, any `test/` folder and `testHosts.tsx`), seen red; then `jest.config.js` and
  `package.json`; `README.md`'s commands table and design notes.

## Phase 2: User Story 2 - fixtures follow the contract (P1)

- [X] T002 [US2] Contract snapshot and fixture check: `scripts/contract/refresh-schemas.mjs` (reads
  `<api>/docs/openapi.yaml` with the API checkout's `yaml` package) writes `src/test/contract/openapi-schemas.json`
  (v0.4.0 from the API's `main` at `2cc80f2`); `src/test/contractFixtures.spec.ts` validates every contract fixture
  against its schema (Ajv 2020-12), refuses a broken fixture, and checks `CONTRACT_VERSION` against the snapshot;
  seen red on the version and on any drifted fixture, then `src/test/contractFixtures.ts` corrected and the comments
  in `src/shared/api/http/dto.ts` and `createHttpApi.ts` moved to v0.4.0.

## Phase 3: User Story 3 - architecture rules (P2)

- [X] T003 [US3] `src/app/architecture.spec.ts`: `shared/` imports neither `features/` nor `app/`; `model/` files
  import no React, React DOM or React Router; seen red on the three hooks; then move
  `src/features/library/model/useAudioPlayback.ts` (with its spec) and `useFormAction.ts` to
  `src/features/library/components/`, and `useScope` from `src/features/requirements/model/requirements.ts` to
  `src/features/requirements/components/useScope.ts`, updating their importers.

## Phase 4: User Story 4 - focus, Upload page, hand-run checks (P2)

- [X] T004 [US4] `src/app/focus.spec.tsx`: add `/library`, `/ui-text`, `/apps`, `/upload`; fix any focus-ring gap
  found in the page itself.
- [X] T005 [US4] `src/features/upload/components/UploadPage.spec.tsx`: the page loads its five cards, reserving an
  engine or core slug selects it in the matching upload card, and a failed load shows the error.
- [X] T006 [US4] Run spec 025's manual checklist on the mock (`npm run dev`, browser pane): keyboard only, the
  announcement and alert roles, the amber banner's contrast in light and dark, the 360px layout; record the results
  in `specs/076-web-test-gates/manual-checks.md`. Screen reader and the deployed test API: not runnable here, said so.
- [X] T007 [US4] `docs/deploy.md`: the web image check count stated as 25 checks from 12 `check(` calls.

## Phase 5: Living documents

- [X] T008 Update `docs/specs/DEVSPEC.md`: the import rules (§3.2), the feature folder note on hooks (§3.1), the
  scripts and gates (§30.1), the contract version; version, date, change log.
- [X] T009 Update `docs/specs/TESTSPEC.md`: the inventory counts, the new specs (§9, §10, §11, §13, §24), the
  coverage floor (§6, §35), the contract check (§13, §35), the hand-run checks and the web image count (§34),
  the focus gap (§35); version, date, change log. UISPEC is unchanged.
- [X] T012 Update `docs/specs/PRD.md` §6: the 80% coverage floor replaces "No coverage threshold is set" (found while
  writing T009; numbered last to keep the earlier ids); version, date, change log.
- [X] T010 `CHANGELOG.md`: an entry under `[Unreleased]` → Added, with a link to this folder.

## Phase 6: Polish

- [ ] T011 Run the steps of `npm run verify` one after another; generate `specs/076-web-test-gates/test-plan.md`
  from `.specify/templates/test-plan-template.md` with the results (final task).

## Dependencies

T001 → T002 → T003 → T004 → T005 → T006 → T007 → T008–T009 → T012 → T010 → T011. Run one at a time (the user's load rule).
