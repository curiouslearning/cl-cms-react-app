**Gates on what the next Publish ships, the pinned versions (Git Issue #148, `specs/148-pinned-versions`), in the gate container.** `node:22-bookworm-slim` (Docker Engine under WSL 2), `git` installed, a fresh `node_modules`: `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size) and `npm run specs:check -- --base origin/develop`, on the branch's final head, all passing:

| Measure | Result |
|---|---|
| Lint | 0 warnings, 0 errors |
| Test suites | 266 passed, 266 total |
| Tests | 6107 passed, 6107 total |
| Coverage (floor 80%) | statements 94.48%, branches 87.19% to 87.21% (two runs of the same code differed by two branches in `src/features/apps/editor`, which this branch doesn't touch: `DocumentForm.tsx` lines 106 to 110 and `CollectionField.tsx` line 174 are covered or not by the tests' timing), functions 96.89%, lines 96.23%; `src/build/` 100%, 81.95%, 100%, 100% |
| Initial JS | 138.58 kB gzip (budget 150 kB) |

The branch adds 14 blocks (`http/dto.spec.ts` 1, mock `gameManifests.spec.ts` 3 and `revisions.spec.ts` 2, `InventoryPage.spec.tsx` 4, `UploadCards.spec.tsx` 1, the new `ItemLine.spec.tsx` 1 and `model/pinnedBy.spec.ts` 2) and removes 7 (`InventoryPage.spec.tsx` 2, `model/newestVersions.spec.ts` 5 with its module): 266 spec files and 2656 blocks by grep (`develop`: 265, 2649).
