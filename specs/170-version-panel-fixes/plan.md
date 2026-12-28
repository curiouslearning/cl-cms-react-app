# Implementation Plan: Language version panel: wrong-language draft and choices

**Branch**: `170-version-panel-fixes` | **Date**: 2026-12-28 | **Spec**: [spec.md](spec.md) |
**Issue**: curiouslearning/cl-cms-express-api#170

## Summary

Tie the language version panel's create to the check it follows and drop a check's late answer; give each item that
needs a choice a picker, and send the choices with the create.

## Technical Context

React 19, TypeScript strict, MUI, Jest with Testing Library and `jest-axe`. No new dependency, no new route, no API
change (`choices` is in the API's contract since #55).

## Constitution Check

- I. Strict types: `LanguageVersionChoice` is typed; no cast, no `any`.
- II. Features: `src/features/apps` (`versions/LanguageVersionPanel.tsx`, `model/languageVersion.ts`) and the client in
  `src/shared/api` (`types.ts`, `http/apps.ts`, `mock/languageVersion.ts`).
- III. Tests first, each rule once at its lowest layer (TESTSPEC 2.2): which choices are kept and what is still to
  choose in `model/languageVersion.spec.ts`; the request's body in `http/apps.spec.ts`; the API's rules for a choice in
  the mock's `languageVersion.spec.ts`; the late answer, the disabled fields and the pickers in
  `LanguageVersionPanel.spec.tsx`. The page's wiring does not change, so `ContentFormPage.spec.tsx` gains nothing.
- IV. Gates: fast mode per commit; CI on the pull request is the full run.
- V. UI: `NativeSelect`, `Field` and `Label` from `src/shared/ui`.
- VI. Accessibility: a visible label per picker naming its kind and text; the count of choices made is in the
  section's polite live region; axe over the section with pickers.
- VII. No new chunk; nothing on the start-up path.
- VIII. Spec Kit straight through; the living documents in the last tasks, body and fragment, one commit each.
- IX. No dependency.

## Design

- `versions/LanguageVersionPanel.tsx`:
  - `checked: { input, result } | null` replaces `result`: the request a result answers, kept with it. "Create draft"
    sends `checked.input` without `dryRun`, so its language, name and revision are the checked ones by construction.
  - `asked`, a ref counting requests: each request takes the next number, a change of language or name takes one too
    (and frees the button), and an answer whose number is no longer the last is dropped.
  - `choices: LanguageVersionChoice[]`: set by the pickers, pruned on a check's answer, emptied on a change of
    language; sent by the create when there are any.
  - The fields and the pickers are `disabled` while creating.
  - `PlacedLists` takes an optional `control` drawn under a row: the picker.
- `model/languageVersion.ts`: `choiceRows` gives one row per distinct item without its candidates in the text and
  without the cap; `keptChoices(choices, needed)` (those still offered); `leftToChoose(choices, needed)` (how many
  distinct items have none).
- `shared/api`: `LanguageVersionChoice`, `LanguageVersionInput.choices`; the HTTP client sends it when given; the
  mock's `matchOf` takes a choice before the match.

## Project Structure

```text
specs/170-version-panel-fixes/   spec.md, plan.md, tasks.md, checklists/requirements.md, test-plan.md (last)
```
