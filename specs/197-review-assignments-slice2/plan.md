# Implementation Plan: Review assignments, slice 2 (web)

**Branch**: `62-review-assignments-slice2` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md) | **Issue**: API #62

## Technical Context

React 19, MUI, TypeScript strict; nothing added. The API's part (its `specs/197-review-assignments-slice2`) releases first.

## Constitution Check

No new screen, route, dependency or state library. One shared component replaces five copies. Pass.

## Decisions

- **`changedSince`** is read on the item and on each recording, `false` when an API from before this slice leaves it out.
  After a Yes or Problem is stored the page clears the mark of what was answered, as it already does for the check.
- **What is sent** (`ItemPanel.submit`): the checks whose answer changed (`isChanged`). Only those are checked for what they
  lack (`answerProblem`); when none changed and one is open, the open ones are, so an empty "Save" still says why.
- **`isOpen(item)`** in `assignmentWords.ts` replaces the comparison with "To do", as "Part done" is work left too.
- **`PagerButton`** (`src/shared/ui/pager-button.tsx`): one button, as the five lists lay the pair out in two ways.
