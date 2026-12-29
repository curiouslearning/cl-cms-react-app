**Gates on the recording worklist page (Git Issue #41, `specs/041-recording-worklist`), in the gate container.** `node:22-bookworm-slim`, `git` installed, a fresh `node_modules`: `npm run specs:check -- --base origin/develop` and `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size), on `276989b` (the reviews' findings fixed, `develop` merged in), all passing:

| Measure | Result |
|---|---|
| Lint | 0 warnings, 0 errors |
| Test suites | 292 passed, 292 total |
| Tests | 6783 passed, 6783 total |
| Coverage (floor 80%) | statements 94.66%, branches 87.79%, functions 96.94%, lines 96.34% |
| Initial JS | 139.2 kB gzip (budget 150 kB) |

The branch adds 42 blocks, with four new spec files, and removes none.
