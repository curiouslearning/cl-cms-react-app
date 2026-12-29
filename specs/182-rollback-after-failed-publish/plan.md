# Implementation Plan: Offer the rollback to the live revision after a later attempt

**Branch**: `182-rollback-after-failed-publish` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/182-rollback-after-failed-publish/spec.md` (Git Issue #182)

## Summary

The history's first item is the newest revision. When its number is higher than the live revision's, a later attempt
exists. A pure function in `model/rollbackOutcome.ts` answers that attempt's number, or null, and two more give the
reason's words. `PublishPage` shows the button and the reason on the live revision, and the longer confirmation. The mock
API's refusal takes the server's rule.

## Technical Context

**Language/Version**: TypeScript (strict), React 19

**Primary Dependencies**: unchanged; no new library

**Storage**: N/A

**Testing**: Jest and React Testing Library. The rule and its words in the model's spec, the page's wiring in
`PublishHistory.spec.tsx`, the mock's rule in its own spec

**Target Platform**: desktop browsers, usable on narrow screens

**Project Type**: web application

**Performance Goals**: start-up size unchanged (the Publish page is loaded on demand)

**Constraints**: no new request: the page already reads the history and the live status

**Scale/Scope**: one page, one mock rule

## Constitution Check

| Principle | How |
|---|---|
| I. Strict types | No `any`, no cast |
| II. Feature-driven | `src/features/publish/`: the rule in `model/`, the button in `components/` |
| III. Behaviour tests | Cases written first and seen failing; each rule once at the lowest layer |
| IV. Green build | Fast mode per commit; `npm run verify` once at the end, as asked for this branch |
| V. Component-driven UI | The existing `Button`, `Muted` and MUI `Stack`; no colour or size outside the theme |
| VI. Accessibility | The reason is the button's description; an axe case with the button enabled |
| VII. Simplicity | Three small pure functions, no state, no request |
| VIII. Spec-driven | One commit per task |
| IX. Dependencies | None added |

No violations, before or after the design.

## Design notes (research)

- **Which data decides**: the history, not `live.running` or the outcome message. It is read with the page and again
  after each action, so the button appears after a failed publish without a reload. Alternative: ask the server for a
  flag; not needed, as the history already holds the answer.
- **The history is a page at a time**: its first page starts with the newest revision, so the first item is enough.
- **Focus**: the button keeps its place in the tree when the reason goes away after a rollback, so focus returns to it.
- **Mock**: a running publish is held apart from its revision list, so the rule counts its number too; then
  `PUBLISH_RUNNING` answers, as on the server.

No data model, contract or quickstart file: no data or request changes. The server's contract change is in its own
folder. `test-plan.md` says how to check the page.

## Project Structure

```text
src/features/publish/
  model/rollbackOutcome.ts        laterAttempt, laterAttemptReason, rollbackDescription (+ spec)
  components/PublishPage.tsx      the button, its reason and the confirmation
  components/PublishHistory.spec.tsx
src/shared/api/mock/revisions.ts  the refusal (+ spec)
docs/specs/DEVSPEC.md, UISPEC.md, TESTSPEC.md and their fragments; CHANGELOG.md
```

**Structure Decision**: the existing `publish` feature; no new file under `src/`.

## Complexity Tracking

None.
