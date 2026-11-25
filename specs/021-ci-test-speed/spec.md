# Feature Specification: CI Test Speed

**Feature Branch**: `021-ci-test-speed`

**Created**: 2026-11-26

**Status**: Draft

**Input**: The CI `verify` job (`.github/workflows/ci.yml`, `npm run verify`) has failed on `main` since 2026-11-20
(runs 44659986833 and 45348579501) and on pull request #14, always with Jest timeouts, never a failed assertion:
`DocumentForm.spec.tsx` (the 600-level FTM document, 60 s timeout), `a11y.spec.tsx` (30 s timeouts, the suite took
797 s) and, on the pull request, `SchemaBuilderPage.spec.tsx` and `AppFormPage.spec.tsx` (15 s). Jest took 1005 s of
the job's 20-minute limit. While `verify` is red, `publish-image` and `request-test-deploy` are skipped, so no frontend
change reaches the test environment. Make `verify` reliably green on GitHub's runners without weakening what the tests
check.

## Clarifications

### Session 2026-11-26

- Q: May the fix change what a test checks, skip tests, or split the a11y suite's checks out? → A: No. Every test keeps
  its assertions and its data (the 600-level document stays 600 levels; axe still runs on the whole document).
- Q: May timeouts simply be raised? → A: Only where a test is genuinely large, with a comment saying why. Prefer making
  the tests or the test setup faster.
- Q: Is a change to the application code in scope? → A: No. The cause is in the test environment (jsdom's selector
  engine), not in the app.

## Root cause (see [research.md](./research.md))

jsdom's `getComputedStyle` matches every CSS rule in the document against the element, through its selector engine,
nwsapi 2.2.28. Role queries (accessible names, hidden checks) and axe call it for every element they look at. Two
defects in nwsapi make that very slow for this app's MUI stylesheet:

1. **Exponential backtracking.** nwsapi writes a CSS identifier as `(?:-|--|…|[\w-])+`, so a hyphen can be matched
   three ways. MUI's NativeSelect brings the rule
   `.MuiInputBase-root:has(> .css-…-MuiNativeSelect-root-MuiSelect-select-MuiInputBase-input-MuiOutlinedInput-input ~ .MuiInputAdornment-root)`,
   whose `:has()` argument nwsapi runs through that expression on every match; the match fails after the long
   hyphenated class and backtracks, doubling with each hyphen (about 0.5 ms a call here). In the 600-level test this
   one rule took 6.1 s of about 7 s of matching; in the a11y suite the two such rules took 31 s of 103 s.
2. **Cache thrash.** nwsapi keeps compiled selectors in an LRU cache of 1000 entries. The app's stylesheet has more
   rules than that, and `getComputedStyle` walks them in the same order for every element, so every lookup misses and
   every selector is parsed and compiled again, for every element. After fixing (1) this was most of what remained.

GitHub's runner for this private repository (2 vCPU, 2 Jest workers) runs about 7–8× slower than a developer laptop,
which turned seconds into the timeouts above.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - `verify` passes on CI (Priority: P1)

A developer merges a reviewed pull request; the `verify` job passes, so the image is published and the test
environment is updated.

**Why this priority**: every frontend deploy to test is blocked until it does.

**Independent Test**: open a pull request with this change; its `verify` check passes on GitHub.

**Acceptance Scenarios**:

1. **Given** the test environment, **When** an element is matched against a `:has()` selector whose argument holds a
   long hyphenated class name followed by `~`, **Then** the match answers correctly and takes milliseconds, not
   seconds.
2. **Given** the test environment and a stylesheet of more than 1000 distinct rules, **When** `getComputedStyle` is
   called again and again, **Then** each selector is compiled once, not once per element (the repeat pass is far faster
   than the first).
3. **Given** the change, **When** the full Jest suite runs, **Then** every test passes with the same assertions as
   before, no test is skipped, and no timeout is raised.
4. **Given** the pull request, **When** CI runs, **Then** the `verify` check passes.

### User Story 2 - Selectors still match exactly as before (Priority: P1)

**Acceptance Scenarios**:

1. **Given** the patched engine, **When** selectors with identifiers that start with `-` or `--`, contain runs of
   hyphens, or use escapes are matched, **Then** they match the same elements as the unpatched engine.
2. **Given** a future nwsapi whose source no longer has the patched line, **When** the tests start, **Then** they fail
   with a message naming the environment file, so the patch is looked at again instead of silently lost.

### Edge Cases

- nwsapi is updated and the pattern is fixed upstream: the environment throws, and the patch is removed or adapted.
- jsdom moves off nwsapi (jsdom 27 uses another selector engine): the patch and its spec are removed with that upgrade.

## Requirements *(mandatory)*

- **FR-001**: The Jest environment loads jsdom's nwsapi with the identifier expression made unambiguous (same language,
  one way to match it).
- **FR-002**: The Jest environment loads nwsapi with a compiled-selector cache large enough for the app's stylesheet.
- **FR-003**: The patch touches nothing else in nwsapi or jsdom, adds no dependency, and fails loudly if it no longer
  applies.
- **FR-004**: No test's assertions, data or timeout are weakened.

## Success Criteria *(mandatory)*

- **SC-001**: The `verify` check passes on the pull request on GitHub.
- **SC-002**: Locally, `a11y.spec.tsx` runs in under half its previous time (103 s before), and no single test in
  it takes more than a few seconds.
