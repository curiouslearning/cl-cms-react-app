# Implementation Plan: CI Test Speed

**Branch**: `022-ci-test-speed` | **Date**: 2026-11-26 | **Spec**: [spec.md](./spec.md)

## Summary

Make the Jest environment load jsdom's selector engine (nwsapi 2.2.28) with two lines changed, so `getComputedStyle`
stops dominating the slow suites: the CSS identifier expression without its ambiguous hyphen alternatives (no
exponential backtracking, same language), and a compiled-selector cache large enough for the app's stylesheet (no LRU
thrash). Both live in `src/test/jsdom-environment.cjs`, which already customizes jsdom for the suites, and are covered
by `src/test/jsdom-environment.spec.tsx`. No test's assertions, data or timeout change. See [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript (strict), React 19; the Jest environment file is CommonJS (as today)
**Testing**: Jest 30, jest-environment-jsdom 30 (jsdom 26.1, nwsapi 2.2.28)
**Constraints**: no new dependency; nothing in the app or its bundle changes (the size gate is unaffected)
**Performance Goals**: `verify` well inside its 20-minute limit on GitHub's 2-vCPU runner

## Constitution Check (v4.1.0)

| Principle | Status | Notes |
| --------- | ------ | ----- |
| I. Type safety | ✅ | No TypeScript relaxed |
| II. Feature architecture | ✅ | Test infrastructure only (`src/test/`) |
| III. Colocated specs | ✅ | `jsdom-environment.spec.tsx` beside the environment |
| IV. Gates | ✅ | `npm run verify` before each commit; CI `verify` is the goal |
| VI. Accessibility | ✅ | axe and role queries run unchanged, on the same trees |
| VII. Performance | ✅ | No app code or bundle change |
| VIII. Spec-driven | ✅ | This folder; one commit per task |
| IX. Dependencies | ✅ | None added (R5: `patch-package` and a jsdom upgrade rejected or deferred) |

## Project Structure

```text
src/test/jsdom-environment.cjs        # loads nwsapi with the two changes
src/test/jsdom-environment.spec.tsx   # matching stays correct, and fast
specs/022-ci-test-speed/              # this feature
CHANGELOG.md
```

## Complexity Tracking

| Violation | Why needed | Simpler alternative rejected because |
| --------- | ---------- | ------------------------------------ |
| Runtime source patch of a dependency (test only) | The two defects are inside nwsapi's closure; nothing can be configured | Timeouts only hide it; a jsdom upgrade is a larger change (R5) |
