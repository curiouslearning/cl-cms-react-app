---
description: "Tasks for Git Issue 124 (web): the Apps tab is a view of the language manifest"
---

# Tasks: The Apps tab is a view of the language manifest (Git Issue #124)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: MANDATORY. Each task's `it(...)` cases are written first and seen failing on the tree before the task.

## Commits

- One task = one commit with its code, its tests and its `[X]` here:
  `<type>(124-apps-tab-manifest-view): <TaskID> <summary>`, body `Spec: specs/124-apps-tab-manifest-view/tasks.md#<TaskID>`,
  `Refs curiouslearning/cl-cms-express-api#124`, `Gates (fast mode): …`, then the `Co-Authored-By` trailer.
- Fast mode: lint, typecheck, the touched folders' specs and, for any change under `src/`, the five whole-tree specs.
- Source comments say "Git Issue 124", never "#" and the number.

## Phase 1: Client and mock

- [X] T001 [US1] Decode the list's `manifest` (FR-001): `types.ts`, `http/languageApps.ts`, its spec (present, null,
  absent).
- [X] T002 [US3, US4] `model/appRows.ts`: `canReset` replaces `hasOverride`; `withState` to or from `removed` shows the
  default title; `withReset` keeps the order (FR-004, FR-005); `appRows.spec.ts`. (Before the mock, T003: once every
  game has a position, `hasOverride` would offer Reset on every app.)
- [X] T003 [US5] Make the mock's Apps tab a view of the language manifest that writes it (FR-007):
  `mock/languageApps.ts`, `mock/gameManifests.ts` (`automaticLanguageApps`), `mock/home.ts`, `mock/activityLibrary.ts`;
  `mock/languageApps.spec.ts` rewritten for US5 (the override-row cases removed with the rows); the Apps tab spec
  checks the language manifest instead of override rows.

## Phase 2: The Apps tab

- [X] T004 [US1, US2, US3] `LanguageAppsTab.tsx` and `LanguageAppRow.tsx`: the manifest line, the QA note and
  read-only list, the copy of Remove, "Removed" and Reset (FR-002, FR-003, FR-006); `LanguageAppsTab.spec.tsx`.

## Phase 3: Living documents

- [X] T005 UISPEC S9 (the Apps tab): the manifest line, the QA note, Reset, the copy; fragment `124-uispec.md`.
- [X] T006 DEVSPEC 12.4 and the mock paragraph; "Not built: a state hint" removed; fragment `124-devspec.md`.
- [X] T007 TESTSPEC: the counts of the touched spec files and the tests added and removed; fragment `124-testspec.md`.
- [X] T008 `CHANGELOG.md` under Unreleased and `test-plan.md`.

## Phase 4: Review findings

- [X] T009 [US1] Review finding (MEDIUM): an API from before manifest states sends `manifest { id, version }` with no
  `state`, which the decoder refused. `LanguageAppsManifest.state` is `GameManifestState | null`
  (`withDefault(nullable(oneOf(...)), null)`); the tab shows no state word and no QA lock when it is null. The
  Manifests page's decoder had the same hard requirement, so its summary reads a missing `state` as `production`
  (what that API does). Tests: `http/languageApps.spec.ts`, `http/gameManifests.spec.ts`, `LanguageAppsTab.spec.tsx`
  (a list whose manifest has no state renders its apps and no state word). DEVSPEC 12.4; fragments `124-devspec.md`,
  `124-testspec.md`.
- [X] T010 Record the product decision of 2026-12-21 (George) in `spec.md` Clarifications: removed and re-added apps
  take their default title, including games already removed today; no data step.
