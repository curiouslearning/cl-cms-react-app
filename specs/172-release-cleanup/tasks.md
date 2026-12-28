---
description: "Tasks for Git Issue 172 (web): cleanup after the 23 Dec release"
---

# Tasks: Cleanup after the 23 Dec release, web part (Git Issue #172)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: no behaviour changes, so none is added; T002 moves tests unchanged.

## Commits

- One task = one commit with its `[X]` here: `<type>(172-release-cleanup): <TaskID> <summary>`, body
  `Spec: specs/172-release-cleanup/tasks.md#<TaskID>`, `Part of curiouslearning/cl-cms-express-api#172`,
  `Gates (fast mode): …`.
- Fast mode: lint, typecheck, the touched folders' specs at two workers and the five whole-tree specs; a documents-only
  commit: lint, `docs.spec.ts`, `indexHtml.spec.ts`, `architecture.spec.ts` and `npm run specs:check`.

## Phase 1: The cleanup

- [X] T001 [US1] The contract snapshot refreshed from the API's `develop` at `2f02af71` with
  `scripts/contract/refresh-schemas.mjs` (FR-001).
- [X] T002 [US2] `src/app/a11y.spec.tsx` split: `a11y.library.spec.tsx` (17 tests) and `a11y.forms.spec.tsx` (11), 28
  stay; the same full names; times before and after in the commit (FR-002).
- [X] T003 [US3] The comment in `src/features/auth/model/permissions.ts` (FR-003).

## Phase 2: Living documents

- [X] T004 PRD section 6: the accessibility files; fragment `172-prd.md`.
- [X] T005 DEVSPEC: the snapshot's source, the accessibility files; fragment `172-devspec.md`.
- [X] T006 UISPEC 7.5: the accessibility files; fragment `172-uispec.md`.
- [X] T007 TESTSPEC: section 8's files and counts, the snapshot's source, the requirement rows; fragment
  `172-testspec.md`.
- [X] T008 `CHANGELOG.md`, `README.md` and `test-plan.md`.

The independent review's findings, if any, become tasks here, one commit each.

## Phase 3: Review findings (28 Dec, approve with nits)

- [X] T009 (L1) The contract snapshot refreshed from the API's branch `172-release-cleanup` at `72cbfde9`, which quotes the
  descriptions YAML cut at a comma: no stray key is left. DEVSPEC 8.1, TESTSPEC, `spec.md` and `test-plan.md` name the
  source.
