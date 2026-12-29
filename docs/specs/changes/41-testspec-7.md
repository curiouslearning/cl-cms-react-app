**Gates on the recording worklist page (Git Issue #41, `specs/041-recording-worklist`), in the gate container.** `node:22-bookworm-slim`, `git` installed, a fresh `node_modules`: `npm run specs:check -- --base origin/develop` and `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size), on `4585126` (both reviews' findings fixed, `develop` at `0cf494e0` merged in), all passing:

| Measure | Result |
|---|---|
| Lint | 0 warnings, 0 errors |
| Test suites | 293 passed, 293 total |
| Tests | 6892 passed, 6892 total |
| Coverage (floor 80%) | statements 94.76%, branches 88.01%, functions 97%, lines 96.41% |
| Initial JS | 139.26 kB gzip (budget 150 kB) |

The branch adds 43 blocks, with four new spec files, and removes none.
