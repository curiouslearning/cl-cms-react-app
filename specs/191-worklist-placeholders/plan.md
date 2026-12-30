# Implementation Plan: Items still to be created on the worklist (web)

**Branch**: `41-worklist-slice3` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

## Summary

The worklist's answer gains `toCreate`. The table shows its lines above the items on page 1, and "Add" opens the library's
`AddAssetDialog` on the worklist.

## Technical Context

**Language/Version**: TypeScript strict, React 19. **Primary Dependencies**: MUI; no new dependency. **Storage**: none.

**Testing**: Jest, React Testing Library, `jest-axe`. **Constraints**: 375 px; zero axe violations; start-up bundle unchanged.

## Decisions

- **The library's dialog, through its `index.ts`**, loaded with `lazy(() => import('@/features/library'))`: a static import
  would make one lazily loaded chunk import another, which `npm run size` refuses. The section's error boundary covers a
  failed download, as for the content form's editor. *Rejected*: a second create form.
- The dialog gets three optional props, absent on the library page: the tags to start with, a note above the form, and what
  to do when the item exists but its recording was not saved (the library says "It is selected in the list", which is not so
  here). `WordForm` takes the tags a new word starts with.
- The mock works `toCreate` out from its rules in force, as it does `notInLibrary`.

## Constitution Check

- I. Strict types: pass. II. Features meet at `index.ts`: pass.
- III. Tests first, each rule once: the mock's rules in `mock/worklist.spec.ts`, the lines' words in `model/toCreate.spec.ts`, the
  dialog's props in `AddAssetDialog.spec.tsx`, the wiring in `WorklistPage.spec.tsx`.
- IV. Fast mode at each commit; the full `verify` once at the end, as this task asks. V. MUI and theme tokens only.
- VI. Text, not colour, tells a line apart; focus goes to the heading after a create; axe. VII. Lazy. IX. No dependency.

No violation.

## Project Structure

```text
src/shared/api/{types.ts,http/libraryDto.ts,mock/worklist.ts}, src/test/contractFixtures.ts, src/test/contract/openapi-schemas.json
src/features/library/index.ts, components/AddAssetDialog.tsx; src/features/words/components/WordForm.tsx
src/features/worklist/model/toCreate.ts                 # a line's words
src/features/worklist/components/{WorklistPage,WorklistTable}.tsx
```
