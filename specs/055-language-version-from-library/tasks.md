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
- [X] T004 [US2] Drafts that may be a person's: `sourceWords('generated')`, `draftLine` and the history and contents
  table words without "AI client" where the source is unknown. Tests: `model/drafts.spec.ts`,
  `versions/ContentVersionHistory.spec.tsx`, `components/ContentsTable.spec.tsx`.
- [X] T005 [US1] [US2] `versions/LanguageVersionPanel.tsx`: language and name, "Check", the result (live region,
  focus), "Create draft" when ready, refusals. Tests: `versions/LanguageVersionPanel.spec.tsx` (with axe).
- [X] T006 [US2] [US3] The content page composes the panel where it applies and opens the draft after a create.
  Tests: `components/ContentFormPage.spec.tsx`.

## Phase 3: Living documents

- [X] T007 UISPEC: S19's section, S14's proposed mark; fragment `55-uispec.md`.
- [X] T008 DEVSPEC: the client's call and the mock's rules; fragment `55-devspec.md`.
- [X] T009 PRD: R-57 delivered by the web app; fragment `55-prd.md`.
- [X] T010 TESTSPEC: the new and changed specs; fragment `55-testspec.md`.
- [X] T011 `CHANGELOG.md` and `test-plan.md`.

## Phase 4: Review findings (APPROVE WITH NITS)

Each finding: its tests first and seen failing, then the code, one commit. The contract snapshot is refreshed in
each task that changes the contract, from the API commit of the same finding (T012: `0d99742b`, T013: `33a757c5`,
T015: `b6d6e2dc`), through a scratch clone of the API.

- [X] T012 [F1, medium] `matched` and `needsChoice`: types, decoder, fixtures, snapshot, the mock's rules (a collision
  suffix on either side, or a slug several target items share, needs a choice), the section's "Pairings to check" and
  "Needs a choice" lists, the pairings on the draft page after a create.
- [X] T013 [F2, medium] `pendingDraft` and `supersededDraftId`: types, decoder, fixtures, snapshot, mock, and the
  section's warning before "Create draft".
- [X] T014 [F4, low] The mock's sound text (one pair of slashes) and its phoneme from the source language; deleted
  items never match.
- [X] T015 [F6, low] `source` in a content's draft summaries (decoded, null from an older API), the mock, and the
  truthful author words in the draft note, the history and the proposed mark.
- [X] T016 [F8, low] The panel's tests assert the real counts.
- [X] T017 UISPEC; fragment `55-uispec.md`.
- [X] T018 DEVSPEC; fragment `55-devspec.md`.
- [X] T019 TESTSPEC; fragment `55-testspec.md`.
- [X] T020 `CHANGELOG.md` and `test-plan.md`.

## Phase 5: Browser check

Each: its tests first and seen failing, then the code, one commit.

- [X] T021 [FR-011] One row per distinct missing item, pairing and reference that needs a choice, by type with the
  counts of items and places, the places folded per row; the cap counts rows (`model/languageVersion.ts`).
- [X] T022 [FR-012] The created draft opens with the focus on the content's title.
- [X] T023 [FR-013] The default name with the target language's name in place of the source's.
- [X] T024 UISPEC; fragment `55-uispec.md`.
- [X] T025 DEVSPEC; fragment `55-devspec.md`.
- [X] T026 TESTSPEC and `test-plan.md`; fragment `55-testspec.md`.

## Phase 6: Merge with develop (#83's web half)

- [X] T027 Requirement ids: #83's web half cited R-57, which the API's PRD gives to #55; its references in the living
  documents cite R-58 (the merged `specs/083-…` folder is not edited). The API's #83 branch claims R-57 too and needs
  the same change when it merges the API's develop.
