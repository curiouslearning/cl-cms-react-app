# Implementation Plan: The contract fixture check without its error-code workaround

**Branch**: `110-error-codes` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/110-error-codes/spec.md`

## Summary

Refresh the committed snapshot of the API contract's schemas from the API branch `110-error-codes` (`98c013e`, which
lists all 44 error codes), remove the fixture check's error-code workaround and the case that guarded it, then bring
the DEVSPEC (8.1), the TESTSPEC (3, 13, 15; 7 after the full run) and `CHANGELOG.md` up to date; `test-plan.md` last.

## Technical Context

**Language/Version**: TypeScript (strict), Node 22 for the refresh script

**Primary Dependencies**: none new (Ajv, already a dev dependency of the fixture check; the API checkout's `yaml` for
the refresh)

**Storage**: N/A

**Testing**: Jest (`src/test/contractFixtures.spec.ts`); lint and typecheck per commit (fast mode)

**Target Platform**: the web app's test suite

**Project Type**: web application (test data and its check only)

**Performance Goals**: N/A

**Constraints**: no product change; no dependency change; `CONTRACT_VERSION` stays `0.4.0`

**Scale/Scope**: one JSON snapshot, one spec file, two living documents, the change log

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check |
|---|---|
| I. Strict Type Safety | The spec file stays strict; removing code adds no cast. Pass |
| II. Feature-Driven Architecture | `src/test/` only. Pass |
| III. Behavior-Focused Testing | The two error fixtures are seen to fail against the old snapshot, then pass; the removed case goes with the code it tested. Pass |
| IV. Green Build & Tests | Fast mode per commit (the user's instruction), `CI=true npm run verify` once at the end. Pass |
| V. Component-Driven UI | Not touched. Pass |
| VI. Accessibility First | Not touched. Pass |
| VII. Simplicity & Performance | Removes code; no bundle change (test files only). Pass |
| VIII. Spec-Driven Development | This folder; one commit per task; independent review before merge. Pass |
| IX. Dependency Discipline | No dependency added or removed. Pass |

Re-checked after design: unchanged, Pass.

## Project Structure

### Documentation (this feature)

```text
specs/110-error-codes/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/requirements.md
└── test-plan.md        # last task, after the full verify
```

No `research.md`, `data-model.md` or `contracts/`: the contract is the API's (its `specs/110-error-codes/contracts/`),
and the trial refresh is recorded in the spec's clarifications.

### Source Code (repository root)

```text
src/test/contract/openapi-schemas.json   # refreshed from the API at 98c013e
src/test/contractFixtures.spec.ts        # the workaround and its case removed
docs/specs/DEVSPEC.md, docs/specs/TESTSPEC.md, CHANGELOG.md
```

**Structure Decision**: no new file outside this folder.

## Complexity Tracking

None.
