# Research: spec documents' numbers and fast mode, web half (issues #137 and #143)

Measured on `42c05b7` (`origin/develop`), macOS host, Node 24, `node_modules` from `npm ci`.

## R1. What the web TESTSPEC counts, and what a script can write

| Count | Where | Derivable | How |
|---|---|---|---|
| Spec files and blocks per layer, Total | section 3 table | yes | `git ls-files -- src`, `*.spec.ts(x)`; blocks are lines matching `^\s*(it|test)(\.each)?(<[^>]*>)?\s*[(\`]` (section 3's grep). Every row matched the document (116/1227, 20/216, 13/99, 3/9, 8/67, 28/294, 1/15, 27/322, 23/125, 9/41, 2/10; Total 250/2425) |
| Mock `schema/` sub-count | section 3, the mock row's Where cell | yes | 9 files, 67 blocks |
| `it.each` blocks | section 3 prose ("163 of the blocks are `it.each`") | yes | lines matching `^\s*(it|test)\.each`: 163. (Only 156 of them also match the block pattern; the prose counts all 163.) Moved into a table row |
| Layers cover every spec file | section 3 | yes | every one of the 250 tracked spec files falls in exactly one layer |
| `scripts/ci/test-ci.sh` "42 case lines" | sections 3 and 12 | no | no pattern is written down; `expect_`/`check_`/`t_` lines give 51, `pass`/`fail` lines 10 |
| Per-file block counts | sections 9 to 12, 16 to 31 tables | no, not for every section | cells carry notes (`1 (\`it.each\`, 9 pages)`, `25 (40 tests at run time)`, `n/a`, `42 case lines`) |
| Several files per row | section 13 | no | `8, 16, 9` for three files in one cell |
| Inline counts | sections 8, 14, 15 | no | prose: `a11y.spec.tsx` (24 blocks…), `lexicon.spec.ts` (25), `` `badge` 5 `` |
| Contract fixtures (42) | section 13 | no | named exports, not a line pattern |
| Pass counts | section 7 | no | from a real run; written as a dated section 7 fragment instead |

Decision: the stamp writes section 3's table (13 rows: 11 layers, Total, `it.each`). Everything else stays by hand.

## R2. `--findRelatedTests` in this repository

`npx jest --listTests --findRelatedTests <file> | wc -l`, of 250 spec files:

| Touched file | Related specs |
|---|---|
| `src/build/chunkGraph.ts` | 1 |
| `src/app/routes.tsx` | 27 |
| `src/features/users/components/UsersPage.tsx` | 28 |
| `src/features/library/components/LibraryPage.tsx` | 30 |
| `src/features/apps/components/AppDetailPage.tsx` | 31 |
| `src/features/apps/builder/NodeEditor.tsx` | 41 |
| `src/shared/lib/format.ts` | 50 |
| `src/shared/ui/page.tsx` | 78 |
| `src/shared/ui/button.tsx` | 93 |
| `src/app/theme.ts` | 97 |
| `src/shared/api/mock/createMockApi.ts` | 124 |
| `src/shared/api/http/transport.ts` | 131 |

The touched folder's own specs (`npx jest --listTests <folder> | wc -l`): `src/features/users` 1, `src/build` 3,
`src/features/library` 20, `src/shared/ui` 23, `src/shared/api/mock` 27, `src/shared/api/http` 28, `src/app` 33
(with `layout/`, `pages/`), `src/features/apps` 38.

Decision: it does not stay small. A feature page already pulls 27 to 41 specs (every app-level spec renders the
whole app), and a shared file 50 to 131, half the suite. The rule is the touched folder's own specs; effects across
folders are CI's to catch, as in the API.

## R3. Does CI run everything the local gates run?

Local gates: `npm run verify` = `npm run lint && npm run typecheck && npm run test:coverage && npm run build && npm run
size` (`package.json`; `src/app/gates.spec.ts` holds it). Accessibility is `jest-axe` inside the Jest specs; the bundle
budget is `npm run size`. CI's `verify` job runs `npm ci` then exactly `npm run verify` with `CI=true`
(`.github/workflows/ci.yml`). `ci-scripts`, `workflows` and `image` run checks `verify` does not. Outside CI: only the
hand-run checks (`npm run smoke:prod`, `scripts/web-image/check-server.mjs`, quickstarts; TESTSPEC section 34), which
were never gates. No blocker.

## R4. Engine placement

`scripts/` is outside Jest's `roots` and outside every `tsconfig` but `tsconfig.node.json` (which includes only
`vite.config.ts`); the repository has no `tsx`. The existing pattern (`scripts/initial-js.mjs` running
`src/build/chunkGraph.ts` by Node's type stripping, tested by `src/build/chunkGraph.spec.ts`) fits: the engine and its
settings are erasable TypeScript in `src/build/` (type-checked with the app's strict flags, measured by coverage), the
entry `scripts/specs.mjs` does git, the disk and the arguments. The entry's tests spawn it in temporary git
repositories (`src/build/specsScript.spec.ts`).
