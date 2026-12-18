**Gates on the spec documents' numbers and fast mode (Git Issues #137 and #143, `specs/143-spec-numbers-fast-flow`), in the gate container.** `node:22-bookworm-slim`, arm64, `git` installed (`env.README.md` section 5): `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size) at `6f74872` (T018), all passing:

| Measure | Result |
|---|---|
| Lint | 0 warnings, 0 errors |
| Test suites | 253 passed, 253 total |
| Tests | 5800 passed, 5800 total |
| Coverage (floor 80%) | statements 94.51%, branches 87.26%, functions 96.84%, lines 96.23%; `src/build/` 100%, 81.95%, 100%, 100% |
| Initial JS | 138.40 kB gzip (budget 150 kB) |

At that commit the branch added 56 blocks (81 tests at run time; 63 blocks and 89 tests after the two reviews' fixes, checked in CI): `src/build/specDocs.spec.ts` 29 (47 tests), `specDocsConfig.spec.ts` 5, `specsScript.spec.ts` 21 (28 tests), `src/app/workflows.spec.ts` 1, and removes none. The first run, at `fb4f86d` (T013), failed 2 tests: `src/app/styling.spec.ts` read the " #137" in the headers of `specDocs.ts` and `specDocsConfig.ts` as hex colors; T017 and T018 fixed them.
