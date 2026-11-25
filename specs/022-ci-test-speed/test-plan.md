# Test Plan: CI Test Speed

**Feature**: `specs/022-ci-test-speed/` | **Branch**: `022-ci-test-speed` | **Date**: 2026-11-26
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when T001 to T005, T007 and T008 were complete (T007 and T008 fix the code review's two low findings).

## 1. Scope

### In scope

- US1: the Jest suites finish well inside CI's limits (the nwsapi identifier expression and its compiled-selector
  cache, loaded by `src/test/jsdom-environment.cjs`).
- US2: selectors match exactly as before; the environment fails loudly if a fix no longer applies.

### Out of scope

- Application code and its bundle: unchanged.
- A jsdom 27 upgrade (another selector engine): deferred ([research.md](./research.md) R5).

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Test environment | Jest + jsdom | `src/test/jsdom-environment.spec.tsx` |
| Whole suite, unchanged assertions | Jest (`CI=true`, 2 workers) | all `*.spec.ts(x)` |
| Static analysis, build, size | `tsc -b`, oxlint, Vite, `npm run size` | `npm run verify` |
| CI | GitHub Actions `verify` on `ubuntu-24.04` (2 vCPU) | pull request #15 |

**Environments**: Node 24.2 on macOS (Apple silicon) locally; Node 22.23.3 on GitHub's runner.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| --- | --- | --- | --- | --- |
| US1 | 1. A `:has()` selector with a long hyphenated class before `~` matches correctly, in milliseconds | `jsdom-environment.spec.tsx` → "matches a :has() selector with a long hyphenated class before "~" correctly, in milliseconds (US1-1)" | `jsdom-environment.cjs` | ✅ Pass (13.4 s without the fix) |
| US1 | 2. With more than 1000 rules, each selector is compiled once | `jsdom-environment.spec.tsx` → "compiles each selector once when the document has more than 1000 rules (US1-2)" | `jsdom-environment.cjs` | ✅ Pass (ratio ≈ 35 without the fix, 4–5 with it; threshold 15) |
| US1 | 3. Every test passes with the same assertions; none skipped; no timeout raised | The whole suite: 224 suites, 4671 tests; `git diff main -- src` touches only `src/test/jsdom-environment.*` | n/a | ✅ Pass |
| US1 | 4. The pull request's `verify` check passes | CI run on #15 (§6) | n/a | see §6 |
| US2 | 1. Hyphenated and escaped identifiers match as before | `jsdom-environment.spec.tsx` → "matches identifiers that start with or contain hyphens, and escaped characters, as before (US2-1)" | `jsdom-environment.cjs` | ✅ Pass |
| US2 | 2. A changed nwsapi makes the environment throw | Manual (§5): needs a different nwsapi on disk; the check is a `source.includes(find)` before each replacement | `jsdom-environment.cjs` | ✅ Checked by reading |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| nwsapi already in `require.cache` (loaded before the environment) | `loadFastNwsapi` returns early; the speed specs would then fail | ✅ |
| `\31 a`-style hex escapes | Not matched by nwsapi 2.2.28 with or without the fix (left out of the spec) | n/a |

## 5. Manual & Exploratory Checklist

- [x] Without the fixes, US1-1 and US1-2 fail (run with `loadFastNwsapi()` commented out, then restored)
- [x] The environment's error names the missing line and `src/test/jsdom-environment.cjs`

## 6. Results

### Latest `npm run verify` (T008, local)

| Gate | Result | Notes |
| --- | --- | --- |
| lint | ✅ | oxlint, 0 errors |
| typecheck | ✅ | `tsc -b` |
| test | ✅ | 224 suites, 4671 tests |
| build | ✅ | Vite |
| size | ✅ | 137.84 kB initial JS (budget 150 kB) |

### Timings (local, `CI=true`, 2 workers)

| | Before (main 8394c9e) | After |
| --- | --- | --- |
| Whole suite (wall) | 326 s | 119 s |
| `a11y.spec.tsx` | 229 s | 38.5 s |
| `DocumentForm.spec.tsx` | 37 s | 14.6 s |
| `AppFormPage.spec.tsx` | 49 s | 4 s |
| `SchemaBuilderPage.spec.tsx` | 30 s | 24.7 s |

### CI

Pull request #15, run 45706013331 (T001–T005), `verify` on `ubuntu-24.04`: **passed** in 8 min (job limit 20).

| | Failing run on main (45348579501) | PR #15 |
| --- | --- | --- |
| Jest (wall) | 1005 s, 4 tests timed out | 412 s, 224 suites / 4671 tests passed |
| `a11y.spec.tsx` | 797 s | 180 s |
| `DocumentForm.spec.tsx` | 176 s | 63 s |
| `SchemaBuilderPage.spec.tsx` | 125 s | 56 s |
| `AppFormPage.spec.tsx` | 42 s | 17 s |

The run for the last commit (T006–T008) is linked on the pull request.

### Coverage

Unchanged: no application code changed.

## 7. Known Gaps & Risks

- The fix patches a dependency's source at load time; an nwsapi or jsdom upgrade must revisit it (the environment
  throws when a line is gone; jsdom 27 drops nwsapi, and the fix can then be removed).
- Timing-based specs: thresholds leave about 3× margin each way (see §3).

## 8. Sign-off

| Role | Name | Date | Result |
| --- | --- | --- | --- |
| Developer (AI) | Claude | 2026-11-26 | Ready |
| Reviewer | | | |
