# Test Plan: One "Games" number on Languages

**Feature**: `specs/045-remove-old-model/` | **Branch**: `45-remove-old-model` | **Date**: 2026-12-31
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Draft (automated part run; not looked at in a browser)

## 1. Scope

- In scope: the "Games" column, the delete rule, the client's and the mock's `games`, the contract snapshot.
- Out of scope: how the API counts (its `languages.service.feature`), and the removed routes (its `access.api.feature`).

## 2. Traceability Matrix

| Story | Acceptance criterion | Spec file and test | Status |
| --- | --- | --- | --- |
| US1 | AC1 one column with the number | `LanguagesPage.spec.tsx` "lists languages with name…" | Pass |
| US1 | AC2 "Delete" off, with the same number | `languageRules.spec.ts` "allows deleting only languages without games"; `LanguagesPage.spec.tsx` "disables deleting…" | Pass |
| US1 | AC3 "Delete" after a confirmation | `LanguagesPage.spec.tsx` "deletes a language without games after confirmation" | Pass |
| FR-003, FR-004 | The API's contract after part 1 | `contractFixtures.spec.ts` | Pass |

## 3. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| A game with a version in each channel counts once | mock `db.spec.ts` "counts the distinct games of a language…" | Pass |
| An older API without `games` | `dto.spec.ts` "reads as the number of games…" (three cases) | Pass |

## 4. Manual & Exploratory Checklist

- [ ] Languages at 375 px and 1280 px, light and dark
- [ ] Against the real API

## 5. Results

Fast mode: the counts are in each commit's `Gates` line. The full `npm run verify` is left to CI.

## 6. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
| Reviewer | | | |
