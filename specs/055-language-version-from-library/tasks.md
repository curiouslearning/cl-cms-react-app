---
description: "Tasks for spec 055, create a language version from the library (web)"
---

# Tasks: Create a language version from the library, web (Git Issue #55)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Prerequisites**: branch `055-language-version-from-library-web` from `origin/develop`; the API contract of branch
`055-language-version-from-library` (`docs/openapi.yaml`, read only).

**Tests**: MANDATORY (Constitution III). Each task's `it(...)` cases are written first, run and seen failing, then
pass on the task's tree.

## Commits

- One task = one commit with its code, its tests and its `[X]` here:
  `<type>(055-language-version-from-library): <TaskID> <summary>`, body
  `Spec: specs/055-language-version-from-library/tasks.md#<TaskID>`, `Refs curiouslearning/cl-cms-express-api#55`
  and `Gates (fast mode): …`.
- Fast mode: lint, typecheck, the touched folders' specs (`npx jest --maxWorkers=2 <folder>`) and, for any change under
  `src/`, the five whole-tree specs.
- Source comments say "Git Issue 55", never "#" and the number.

## Phase 1: Foundational (client and mock)

- [X] T001 Decode the result: `LanguageVersionResult`, `MissingReference`, the `generated` source; the contract
  snapshot refreshed from the API branch; fixtures `languageVersionResultJson` and `languageVersionCreatedJson`.
  Tests: `http/dto.spec.ts`, `contractFixtures.spec.ts`.
- [X] T002 [US1] [US2] The call over HTTP and in the mock (one commit, as `AppContentsApi` gains it): the POST and its
  body; the mock's match by key, choices, dry run, nothing stored when missing, a pending `generated` draft on the
  target document or a proposed one, the refusals; the seed's Haitian Creole and Hindi letters. Tests:
  `http/apps.spec.ts`, `mock/languageVersion.spec.ts`, `mock/seedApps.spec.ts`.

## Phase 2: User Stories

- [X] T003 [US1] The words: `model/languageVersion.ts` (summary, groups, item lines, the 50 cap). Tests:
  `model/languageVersion.spec.ts`.
- [ ] T004 [US2] Drafts that may be a person's: `sourceWords('generated')`, `draftLine` and the history and contents
  table words without "AI client" where the source is unknown. Tests: `model/drafts.spec.ts`,
  `versions/ContentVersionHistory.spec.tsx`, `components/ContentsTable.spec.tsx`.
- [ ] T005 [US1] [US2] `versions/LanguageVersionPanel.tsx`: language and name, "Check", the result (live region,
  focus), "Create draft" when ready, refusals. Tests: `versions/LanguageVersionPanel.spec.tsx` (with axe).
- [ ] T006 [US2] [US3] The content page composes the panel where it applies and opens the draft after a create.
  Tests: `components/ContentFormPage.spec.tsx`.

## Phase 3: Living documents

- [ ] T007 UISPEC: S19's section, S14's proposed mark; fragment `55-uispec.md`.
- [ ] T008 DEVSPEC: the client's call and the mock's rules; fragment `55-devspec.md`.
- [ ] T009 PRD: R-57 delivered by the web app; fragment `55-prd.md`.
- [ ] T010 TESTSPEC: the new and changed specs; fragment `55-testspec.md`.
- [ ] T011 `CHANGELOG.md` and `test-plan.md`.
