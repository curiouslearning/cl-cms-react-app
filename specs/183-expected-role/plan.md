# Implementation Plan: Every change of a user says which role the page showed

**Branch**: `183-expected-role` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

## Summary

`AllowedUserPatch.expectedRole` becomes required, so the compiler finds any change without it. The HTTP client always
sends it and the sample-data server always compares it.

## Technical Context

TypeScript strict, React 19, Jest. No new dependency, component or file under `src/`.

## Constitution Check

*GATE: passes before and after design.*

- I: a stricter type, no cast. II: `src/shared/api` only; the page already complies. III: the changed cases are seen
  failing first. IV: fast mode per commit; one full run at the end, asked for by the session that started the work.
- V, VI: no UI change. VII to IX: no hook, component or dependency; living documents by fragment.

## Design

- `src/shared/api/types.ts`: `expectedRole: Role`.
- `src/shared/api/http/users.ts`: the body always holds `expectedRole`.
- `src/shared/api/mock/curation.ts`: compared without the check for undefined.
- Tests: `http/users.spec.ts` (the case of an empty patch goes: there is none any more), `http/createHttpApi.spec.ts`,
  `mock/curation.spec.ts`.

No `research.md`, `data-model.md`, `contracts/` or `quickstart.md`: nothing was unknown and no data changes.

## Complexity Tracking

No violation.
