# Test Plan: Cleanup after the 23 Dec release, web part

**Feature**: `specs/172-release-cleanup/` | **Branch**: `172-release-cleanup-web` | **Date**: 2026-12-28
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for review

## 1. Scope

- In: the contract snapshot (US1), the split of the slowest accessibility file (US2), one comment (US3).
- Out: the API parts of Git Issue #172; the per-role sweeps, which are not split.

## 2. Test Approach

Jest 30 with Testing Library and `jest-axe` in jsdom, Node 22 in Docker (`node:22-bookworm-slim`), two workers;
`tsc -b` and oxlint. No behaviour changes, so no test is added.

## 3. Traceability Matrix

| Story | Acceptance criterion | Proof | Status |
| ----- | -------------------- | ----- | ------ |
| US1.1 | The snapshot is the script's output for the API's contract; every fixture passes | `src/test/contractFixtures.spec.ts`; the script run in the gate container, its output committed unedited | ✅ Pass |
| US2.1 | The same 56 tests in three files, 134 in the suite | The full names and results of `src/app/a11y*` before and after, sorted and compared: identical, 134 and 134 | ✅ Pass |
| US2.2 | No file takes as long as the old one | The times in §6 | ✅ Pass |
| US3.1 | The comment is on `canEdit` and matches the code | Read; the rule is `permissions.spec.ts` → "lets admins and users edit, but not contributors" | ✅ Pass |

## 4. Edge Cases & Negative Tests

None new: no behaviour changes.

## 5. Manual & Exploratory Checklist

- Not applicable: nothing the app ships changes but a comment.

## 6. Results

Seconds per file, `npx jest --maxWorkers=2 src/app/a11y`, in the gate container on a machine shared with other jobs.
The first two columns are the first and second run before the split, the last two after it; the later runs met less
load, as the unchanged role files show, so compare the split files with the role files of the same run.

| File | Before 1 | Before 2 | After 1 | After 2 |
| ---- | -------- | -------- | ------- | ------- |
| `a11y.spec.tsx` | 98.3 (56 tests) | 69.8 | 11.3 (28 tests) | 8.9 |
| `a11y.library.spec.tsx` | | | 26.5 (17 tests) | 17.5 |
| `a11y.forms.spec.tsx` | | | 16.8 (11 tests) | 10.6 |
| `a11y.contributor.spec.tsx` (26 tests) | 49.3 | 28.4 | 21.6 | 15.3 |
| `a11y.user.spec.tsx` (26 tests) | 27.4 | 26.1 | 22.1 | 16.7 |
| `a11y.admin.spec.tsx` (26 tests) | 34.3 | 26.7 | 27.0 | 18.7 |
| The whole suite, wall clock | 112.9 | 82.3 | 71.2 | 45.3 |

Fast mode passed at every commit (each commit's `Gates (fast mode):` line). No full run: CI's `verify` on the pull
request is the branch's one full run.

## 7. Known Gaps & Risks

- Tests: none added or removed; three files hold what one held.
- The snapshot comes from the API's branch `172-release-cleanup` at `72cbfde9`, not from its `develop`: that commit quotes
  the descriptions an unquoted comma had cut (`AuditChange.tokenId` among them), so the snapshot holds no stray key. If
  the API branch's contract changes before its merge, refresh the snapshot again from `develop`.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Claude (agent) | 2026-12-28 | Ready |
| Reviewer  |      |      |          |
