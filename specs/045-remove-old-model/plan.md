# Implementation Plan: One "Games" number on Languages (web)

**Branch**: `45-remove-old-model` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)

## Summary

`LanguageWithCounts` has `games` instead of the two old counts; the table and the delete rule read it.

## Technical Context

**Language/Version**: TypeScript strict, React 19. No new dependency. **Testing**: Jest, React Testing Library.

## Decisions

- `totalGames` goes: the sum is the API's now, and a function that returns one field says nothing.
- The mock counts distinct games whatever their channel, as the API does. A game with one version in each channel counted
  twice in the mock's old sum, and once in the API's.

## Constitution Check

Types strict, tests first, each rule once (the number in `mock/db.spec.ts`, the rule in `languageRules.spec.ts`, the column in
`LanguagesPage.spec.tsx`), no new string of colour or size, no bundle change. No violation.

## Project Structure

```text
src/shared/api/{types.ts,http/dto.ts,mock/db.ts,mock/catalog.ts}, src/test/{languages.ts,contractFixtures.ts}
src/test/contract/openapi-schemas.json
src/features/languages/{components/LanguagesPage.tsx,model/languageRules.ts}
```
