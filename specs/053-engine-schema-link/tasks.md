---

description: "Tasks for spec 053, linking a schema app to its engine (web part of issue #53)"
---

# Tasks: Link a schema app to its engine

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/engine-link.md](contracts/engine-link.md)

**Prerequisites**: branch `053-engine-schema-link` from `origin/develop` (`0e27d89`); the API's spec 040 (merged)

**Tests**: MANDATORY (Constitution III). Each code task writes its `it(...)` cases first, runs them and sees them fail,
then implements.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1 to US3)

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(engine-link): <TaskID> <summary>`, body
  `Spec: specs/053-engine-schema-link/tasks.md#<TaskID>`.
- Fast mode (the user asked for it): each commit runs `npm run lint`, `npm run typecheck` and the spec files of the
  files it touches, and says so in a `Gates (fast mode): …` line. `npm run verify` runs once at the end (T009).
- The spec artifacts are committed as `docs(engine-link): ...` before T001.

## Phase 1: Foundational (client and mock)

Blocks every story: the app types carry the link and the client can set it.

- [X] T001 Client and mock learn the engine link:
  - `src/shared/api/types.ts`: `AppSummary.engineSlug` and `App.engineSlug` (`string | null`); `AppPatch.engineSlug?`
    (`string | null`, "null unlinks").
  - `src/shared/api/http/dto.ts`: decode `engineSlug` with `withDefault(nullable(string), null)` (absent → null).
  - `src/shared/api/http/apps.ts`: `update` sends `engineSlug` when it is set, `null` included, and nothing else
    unset.
  - `src/shared/api/schemaErrors.ts`: `engineLinkedOf(error)` → `{ engineSlug, appId, appName }` for a 409
    `ENGINE_ALREADY_LINKED`, else `null`.
  - `src/shared/api/mock/db.ts` (`AppRecord.engineSlug?: string | null`) and `src/shared/api/mock/apps.ts`: list and
    detail carry it; `update` follows the API: trimmed; empty → 400 `VALIDATION_ERROR`; not in `db.engines` → 400
    `VALIDATION_ERROR` `Unknown engine "<slug>"` at `["engineSlug"]`; held by another app → 409
    `ENGINE_ALREADY_LINKED` with `{ engineSlug, appId, appName }`; the same engine → no-op; `null` unlinks; a refused
    patch changes nothing (name and URL included).
  - `src/test/contractFixtures.ts`: `appSummaryJson` and `appJson` carry `engineSlug`.
  - Tests: `http/apps.spec.ts` (decode, absent field, PATCH bodies), `schemaErrors.spec.ts`, `mock/apps.spec.ts`
    (every rule above, admin only).

## Phase 2: User Story 1 - Anyone signed in sees an app's engine (P1)

**Goal**: the link is visible. **Independent test**: link through the client, open the list and the page as any role.

- [X] T002 [P] [US1] "Engine" column on the Game library list in `src/features/apps/components/AppListPage.tsx`: the
  slug, or "Not linked" (muted). Tests in `AppListPage.spec.tsx` (US1 scenario 1).
- [X] T003 [US1] The "Engine" card, read-only part, in `src/features/apps/components/EngineLinkCard.tsx`, rendered by
  `AppDetailPage.tsx` between the app card and Contents: region "Engine"; the linked or not-linked statement per
  [contracts/engine-link.md](contracts/engine-link.md); no controls for editors and contributors. Tests in
  `EngineLinkCard.spec.tsx` (US1 scenarios 2, 3).

## Phase 3: User Story 2 - An admin links an app to its engine (P1)

- [X] T004 [P] [US2] Pure model `src/features/apps/model/engineLink.ts`: `engineOptions(engines, apps, appId)`
  (`label` "<title> (<slug>)", `heldBy` the other app's name or null) and `linkChange(current, picked)` →
  `none | link | move | unlink`. Tests in `engineLink.spec.ts`.
- [X] T005 [US2] Admin picker and save in `EngineLinkCard.tsx`: loads engines and apps (admins only; "Loading…",
  failure "Couldn't load the engines: <message>" with "Try again to load the engines"; none: "No engine has been
  uploaded yet, so there is nothing to link."); select "Engine" ("Not linked" + options, held ones disabled with
  " — linked to <app>"); "Save engine" (`aria-disabled` with "Pick another engine to save." while unchanged,
  "Saving…" while busy, repeat clicks ignored); a first link saves without asking and toasts "App "<name>" linked to
  the engine "<slug>""; the page's app updates; a 409 `ENGINE_ALREADY_LINKED` shows "The engine "<slug>" is already
  linked to the app "<appName>"." with "Open <appName>" and reloads the picker; other refusals show the server's
  message. Tests (US2 scenarios 1–5, axe on the admin card).

## Phase 4: User Story 3 - An admin changes or removes the link (P2)

- [X] T006 [US3] Move and unlink with the shared confirmation in `EngineLinkCard.tsx` (titles, text and buttons per
  the contract; not destructive); cancel changes nothing; toasts "App "<name>" moved to the engine "<slug>"" and
  "App "<name>" unlinked from the engine "<slug>"". Tests (US3 scenarios 1–3).

## Phase 5: Polish (documents, changelog, test plan)

- [X] T007 [P] Update `docs/specs/UISPEC.md` (S13 column, S14 Engine card, §7.3 confirmations, §9.2 action row,
  status, date, change log).
- [X] T008 [P] Update `docs/specs/DEVSPEC.md` (§20.1 the link, §31 no longer "not built", status, date, change log).
- [X] T009 [P] Update `docs/specs/TESTSPEC.md` (§25 counts and R-22 row, status, date, change log), after running
  `npm run verify` and `npm run test:coverage`.
- [X] T010 [P] Update `docs/specs/PRD.md` (R-22 delivered: drop the "partly built" note, status, date, change log).
- [X] T011 Update `CHANGELOG.md` under `## [Unreleased]`.
- [ ] T012 Generate `specs/053-engine-schema-link/test-plan.md` from `.specify/templates/test-plan-template.md`.

## Phase 6: QA findings (independent review, 2026-12-11)

Run before T009 and T012, which record the final counts.

- [X] T013 [US2] Fix T005: after a 409 `ENGINE_ALREADY_LINKED` the picker goes back to the current link (the refused
  engine is now disabled), and a new pick clears an old refusal, in
  `src/features/apps/components/EngineLinkCard.tsx`. Tests in `EngineLinkCard.spec.tsx`.
- [X] T014 [US1] [US2] [US3] Fix T003, T005, T006 tests: US1 scenario 3 for contributors too (no button); US3
  scenario 3 checks the reason "Pick another engine to save."; a save in progress shows "Saving…", locks the picker
  and sends one request for a double click, in `EngineLinkCard.spec.tsx`.
- [X] T015 Fix T001: the mock checks the engine link before the name (as the API), refuses a slug over 64 characters
  (400 `VALIDATION_ERROR`), and leaves `updatedAt` alone when a patch changes nothing, in
  `src/shared/api/mock/apps.ts`. Tests in `mock/apps.spec.ts`.

## Dependencies

- T001 before everything. T002 and T004 after T001, in parallel. T003 before T005; T005 before T006.
- Polish after T006; T009 needs the final `verify`.

## Parallel examples

- After T001: T002 (list) and T004 (model) touch different files.
- Polish: T007, T008, T010 touch different documents.

## Implementation strategy

MVP = T001 to T005 (see and set the link). T006 adds correction. Out of scope (spec): create-time link, the
engine-schema read, the issue's other parts.
