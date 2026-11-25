# Research: CI Test Speed

## R1 What the failing runs show

- Run 45348579501 (`main`, 2026-11-24): Jest `Time: 1005 s` of the 20-minute job. `a11y.spec.tsx` 797 s (3 tests over
  30 s), `DocumentForm.spec.tsx` 176 s (the 600-level picker test over 60 s), `SchemaBuilderPage.spec.tsx` 125 s,
  `ContentFormPage.spec.tsx` 107 s. Every failure is `Exceeded timeout`; no assertion failed.
- The repository is private, so `ubuntu-24.04` is the 2-vCPU runner; `jest.config.js` uses 2 workers under `CI=true`.
  The same a11y suite takes 103 s on a laptop in band: CI is about 7.7× slower.

## R2 Where the time goes (CPU profiles, `node --cpu-prof`, in band)

- **DocumentForm, 600 levels**: about 6.2 s of the test's CPU is a single regular expression in nwsapi (`reOptimizer`),
  reached from `window.getComputedStyle` ← `dom-accessibility-api` (accessible names for role queries). Timing each CSS
  rule in jsdom's `style-rules.js` showed one rule taking 6076 ms over 13 090 matches:
  `.MuiInputBase-root:has(> .css-…-MuiNativeSelect-root-…-MuiOutlinedInput-input ~ .MuiInputAdornment-root)`.
- **a11y**: before any change, the two NativeSelect `:has(… ~ …)` rules took 31 s of 103 s. After fixing the
  expression, `getComputedStyle` was still 49 s of 68 s CPU, 39 s of it from axe's `displayHidden` check on every
  element, and nwsapi's `compile` + `parse` + cache `set` were about 25 s: selectors compiled again on every match.

## R3 Why the expression is slow

nwsapi 2.2.28 (`src/nwsapi.js`):

```js
identifier = '(?:-|--|' + unicode + '[' + HSP + ']' + '?|\\\\[^' + VSP + ']|' + noascii + '|[\\w-])+',
```

A hyphen matches `-`, the first character of `--`, and `[\w-]`. When the anchored match fails (the `:has()` argument
continues with ` ~ .MuiInputAdornment-root` after the long class), the engine tries every way to split the hyphens:
cost doubles with each hyphen (measured: 8 hyphens 0.8 ms, 14 hyphens 6.4 ms per match). Removing `-|--|` leaves the
same language, because `[\w-]+` already matches any run of hyphens, and only one way to match it: 0.014 ms for the
NativeSelect argument, 35× faster, with the same captures.

## R4 Why the cache misses

`matchResolvers` (and the other three caches) are `createCache()` LRUs with `CACHE_LIMIT = 1000`. jsdom's
`getComputedStyle` calls `matches(rule.selectorText)` for every rule of every stylesheet, in order, for each element.
With more than 1000 distinct selectors in the document (MUI/Emotion inserts a rule per styled variant and keeps them
for the whole suite), a cyclic scan larger than an LRU misses on every lookup, so every selector is parsed and compiled
for every element. A limit of 50 000 holds every selector the suites produce; the cache stores compiled matchers only,
never DOM results, so correctness does not depend on its size.

## R5 Options considered

| Option | Verdict |
| ------ | ------- |
| Raise the timeouts (or the job limit) | Rejected: the suites would still take ~17 min and grow with every test; hides the cause. |
| Mock `getComputedStyle` or turn off axe's hidden checks | Rejected: weakens the accessibility and role checks. |
| Fewer levels in the 600-level test, fewer a11y cases | Rejected: changes what the tests check (spec 008 SC-004, spec 004). |
| Upgrade jsdom to 27 (another selector engine) through `@jest/environment-jsdom-abstract` | Deferred: a new direct dependency and a jsdom major upgrade across 4 600 tests; separate, larger change. |
| `patch-package` on nwsapi | Rejected: a new dependency and a `postinstall` step for a two-line change. |
| Load nwsapi with the two lines changed from the Jest environment file (chosen) | Test-only, no dependency, contained in `src/test/jsdom-environment.cjs`, fails loudly if nwsapi changes. |

## R6 Results (laptop, Apple silicon)

| | Before | After |
| - | - | - |
| `a11y.spec.tsx` (in band) | 103 s, slowest test 5.7 s | 35 s, slowest test 1.5 s |
| DocumentForm 600-level tests | NativeSelect rule 6076 ms | 338 ms |
