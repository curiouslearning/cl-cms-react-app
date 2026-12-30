# Test Plan: Review assignments are shown only where the review flow is on

**Feature**: `specs/196-review-assignments-gate/` | **Branch**: `62-review-assignments-gate` | **Date**: 2026-12-30
**Spec**: [spec.md](./spec.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Built; the full run is CI's on the pull request

## 1. Traceability

| Acceptance criterion | Spec file → test name |
| -------------------- | --------------------- |
| US1.1 no menu item, both addresses and the breadcrumb not found | `src/app/reviewAssignments.off.spec.tsx` → "has no menu item for a %s, and an address of one is not found"; `permissions.spec.ts`, `breadcrumbs.spec.ts`, `prefetch.spec.ts` |
| US1.2 an API that does not say reads as no | `reviewAssignments.off.spec.tsx` → "takes an API from before the permission as off, and asks it for no assignment"; `http/dto.spec.ts`, `sessionInfo.spec.ts` |
| US1.3 on, everything as before | `reviewAssignments.off.spec.tsx` → "has both where they are on"; every spec of `src/features/review-assignments`, unchanged |
| FR-003 the mock | `mock/reviewAssignments.spec.ts` → "says that staff may use it while the server has reviewers on, and answers 404 to every call once it is off" |

## 2. Results (fast mode)

| Gate | Result |
| ---- | ------ |
| lint, typecheck | 0 errors |
| `src/shared/api`, `src/features/auth`, `src/features/review-assignments`, `src/test`, the source rules (T001) | 4330 of 4330 |
| `src/app`, `src/features/auth`, `src/features/review-assignments` (T002) | 3887 of 3887 |

Coverage, build and the size budget were not run on this machine; CI's `verify` runs them.

## 3. Not checked

- The two pages in a browser, and the web against the real API with the setting on and off.
