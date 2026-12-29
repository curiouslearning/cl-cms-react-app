**Gates on the recording worklist page (Git Issue #41, `specs/041-recording-worklist`), in the gate container.** `node:22-bookworm-slim`, `git` installed, a fresh `node_modules`: `npm run specs:check -- --base origin/develop` and `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size), on the branch's last code commit with this entry's test plan, all passing:

| Measure | Result |
|---|---|
| Lint | 0 warnings, 0 errors |
| Test suites | 292 passed, 292 total |
| Tests | 6749 passed, 6749 total |
| Coverage (floor 80%) | statements 94.62%, branches 87.69%, functions 96.93%, lines 96.32% |
| Initial JS | 139.2 kB gzip (budget 150 kB) |

The branch adds 30 blocks, with four new spec files, and removes none.
