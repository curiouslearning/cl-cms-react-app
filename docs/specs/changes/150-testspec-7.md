**Gates on the small web fixes from the test of `develop` (Git Issue #150, `specs/150-small-web-fixes`), in the gate container.** `node:22-bookworm-slim` (Docker Engine under WSL 2), `git` installed, a fresh `node_modules`: `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size) and `npm run specs:check -- --base origin/develop`, on the branch's final head, all passing:

| Measure | Result |
|---|---|
| Lint | 0 warnings, 0 errors |
| Test suites | 267 passed, 267 total |
| Tests | 6151 passed, 6151 total |
| Coverage (floor 80%) | statements 94.5%, branches 87.26%, functions 96.89%, lines 96.24%; `src/build/` 100%, 81.95%, 100%, 100% |
| Initial JS | 138.56 kB gzip (budget 150 kB) |

The branch adds 28 blocks (22 with the fixes, 6 with the review's tests) and removes none, with one new spec file (`inventory/components/PreviewThumb.spec.tsx`): 267 spec files and 2684 blocks by grep (`develop`: 266, 2656).
