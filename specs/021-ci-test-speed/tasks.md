---
description: "Task list for CI test speed"
---

# Tasks: CI Test Speed

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md)

**Tests**: Constitution III. Each task writes its failing test first.

## Format: `[ID] [Story] Description`

## Phase 1: Spec

- [X] T001 Spec, research, plan and tasks for CI test speed

## Phase 2: The selector engine

- [X] T002 [US1, US2] Load nwsapi with an unambiguous identifier expression (`src/test/jsdom-environment.cjs`); specs:
  a `:has(> <long hyphenated class> ~ …)` match is correct and fast, hyphen/escape identifiers match as before, and the
  environment throws if the line is gone (`jsdom-environment.spec.tsx`)
- [ ] T003 [US1] Load nwsapi with a compiled-selector cache of 50 000 entries; spec: with more than 1000 rules, a
  repeat `getComputedStyle` pass is much faster than the first (`jsdom-environment.spec.tsx`)

## Phase 3: Delivery

- [ ] T004 Update `CHANGELOG.md`
- [ ] T005 Generate `test-plan.md` (traceability, `npm run verify`, the CI run)
