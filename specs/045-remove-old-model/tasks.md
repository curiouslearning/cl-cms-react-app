---
description: "Tasks for Git Issue 45, part 1 (web): one Games number on Languages"
---

# Tasks: One "Games" number on Languages (Git Issue #45, part 1, web)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: MANDATORY, written first and seen failing. One task = one commit with its `[X]`:
`<type>(045-remove-old-model): <TaskID> <summary>`, body `Spec: specs/045-remove-old-model/tasks.md#<TaskID>` and
`Gates (fast mode): …`.

- [X] T001 The contract snapshot of the API's part 1, and the fixtures and stubs without `autoAddManifest` and `autoAddedTo`
  (FR-003, FR-004). Tests: `contractFixtures.spec.ts`, `uploads.spec.ts`, `App.spec.tsx`.
- [X] T002 [US1] `games` in the client, the mock, the table and the delete rule; the two old counts go (FR-001, FR-002,
  FR-003). Tests: `LanguagesPage.spec.tsx`, `languageRules.spec.ts`, `mock/db.spec.ts`, `http/languages.spec.ts`, `dto.spec.ts`.
- [X] T003 PRD: what is left of the old model; fragment `45-prd.md`.
- [ ] T004 UISPEC: the Languages table; fragment `45-uispec.md`.
- [ ] T005 DEVSPEC: 12.3, 22, 26; fragment `45-devspec.md`.
- [ ] T006 `CHANGELOG.md`, `test-plan.md`, and the TESTSPEC's fragment `45-testspec.md`.

T001 → T002 → T003 to T006. No two tasks run in parallel.
