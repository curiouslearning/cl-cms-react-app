# TESTSPEC — Curious Learning CMS (web)

**Status:** v0.61 (Git Issue #45) · **Last updated:** 2026-12-31
**Trace targets:** PRD v0.43 · DEVSPEC v0.59 · UISPEC v0.50

This document is the source of truth for how the web app (`cl-cms-react-app`) is checked: which test files exist,
what each group covers, how to run them, which checks are done by hand, and what counts as passing. It introduces no
behaviour. Behaviour is in DEVSPEC.md, screens and wording in UISPEC.md, and the requirement ids (R-01 to R-66) in
PRD.md (the same ids as the product PRD in `cl-cms-express-api/docs/specs/PRD.md`).

Written from reading the code at `4614e2f` (`main`); not checked by running the app or the tests, except the pass
count in section 7, which comes from a real run. Test counts are from grep (see section 3) and were not checked by
running Jest; section 3's table is written by `npm run specs:stamp` from the files git tracks (Git Issue #137). UI text (Git Issue #43, R-47 to R-49) was added on 2026-12-10 from the code at `3300107`: sections 3, 7,
8, 13, 14, 31 and 32 give the counts there, taken the same way.

---

## 1. Scope

- In scope: everything under `src/` that Jest runs, the build and size gate (`scripts/initial-js.mjs`), the CI
  scripts' self-test (`scripts/ci/test-ci.sh`), the workflows in `.github/workflows/`, and the hand-run checks
  (`scripts/smoke-prod.mjs`, `scripts/web-image/check-server.mjs`, the `specs/<###>/quickstart.md` walk-throughs).
- Out of scope: the API's own tests (see the API repo's TESTSPEC.md) and infrastructure (`cl-cms-infra-tofu`).
- The web app is tested against an **in-memory mock** of the CMS API (`src/shared/api/mock/`) and, for the HTTP
  client, against a **fake `fetch`** (`src/test/fakeFetch.ts`) answering with contract-shaped JSON
  (`src/test/contractFixtures.ts`). No test talks to a running API, and no MSW is used.

## 2. Tooling and test environment

| Piece | What | Where |
|---|---|---|
| Runner | Jest 30 with `babel-jest` (Babel presets env, react, typescript); Vite does not use Babel | `jest.config.js`, `babel.config.cjs` |
| Test files | `**/*.spec.ts` and `**/*.spec.tsx` under `src/` only (`roots: ['<rootDir>/src']`); placed next to the file they test | `jest.config.js` |
| DOM | jsdom via a custom environment that adds Node's `fetch`, `Request`, `Response`, `Headers`, `AbortController`, `AbortSignal`, `ReadableStream`, `TextEncoder`/`TextDecoder` and `structuredClone`, and patches two lines of nwsapi for speed (throws if nwsapi changes) | `src/test/jsdom-environment.cjs` (its own spec: `src/test/jsdom-environment.spec.tsx`) |
| Setup | `@testing-library/jest-dom` matchers; `jest-axe`'s `toHaveNoViolations`; Testing Library `asyncUtilTimeout` 5 s | `src/test/setup.ts` |
| Timeouts and workers | `testTimeout` 15 s (a spec that renders heavy pages or documents raises its own with `jest.setTimeout`; `DocumentForm.spec.tsx` takes 60 s, Git Issue #199); `maxWorkers` one fewer than the CPUs, from two to four (three on a four-CPU runner), on a GitHub runner (`GITHUB_ACTIONS=true`), two when only `CI=true` (the local gate run), Jest's default otherwise; `TZ=UTC` set for every run; a spec that needs another zone names it for `src/test/zone-environment.cjs` in its first comment (Git Issue #171) | `jest.config.js` |
| Module mapping | `@/` → `src/`; `@rjsf/*` loaded from their ES build (transformed); images → `src/test/file-stub.ts` | `jest.config.js` |
| UI driving | React Testing Library 16, `@testing-library/user-event` 14, queries by role and label | each spec |
| Accessibility | `jest-axe` 11 (axe-core). jsdom cannot paint, so axe's color rules do not run; contrast is checked on the theme instead (`src/app/theme.spec.tsx`) | `src/app/a11y.spec.tsx`, `a11y.library.spec.tsx`, `a11y.forms.spec.tsx`, `a11y.<role>.spec.tsx` and per-page specs |
| Type check | `tsc -b`; tests are type-checked through `tsconfig.test.json` (types `vite/client`, `jest`, `node`) | `tsconfig*.json` |
| Lint | oxlint with plugins react, typescript, oxc; `react/rules-of-hooks` is an error, `react/only-export-components` a warning | `.oxlintrc.json` |
| Spec documents' numbers | `scripts/specs.mjs` (Node type stripping) running `src/build/specDocs.ts` with `src/build/specDocsConfig.ts`; needs `git` (section 3) | `npm run specs:stamp`, `npm run specs:check` |
| Real browser (optional) | `playwright-core` driving an installed Edge or Chrome; downloads no browser | `scripts/smoke-prod.mjs` |

### 2.1 Render helpers and fakes

| Helper | Use |
|---|---|
| `renderRoute()` (`src/test/render.tsx`) | One page inside the app providers and a memory router, backed by `createMockApi()`; optional role and `RequireSession`; other URLs render a `LocationProbe` |
| `renderSection()` (`src/test/renderSection.tsx`) | A language-scoped section under the session guard and `LanguageLayout` (`src/test/LanguageLayout.tsx`), with an optional remembered language |
| `renderApp()` (`src/app/test/renderApp.tsx`) | The whole app at a URL, on the mock or on the HTTP client over `fakeFetch`; `RouterSpy` exposes location and `navigate` |
| `TestProviders`, `LocationProbe` (`src/test/providers.tsx`) | Theme, API, toasts, confirmations and session providers |
| `renderThemed()`, `resolvedStyle()` (`src/test/style.tsx`) | Read the computed look under the CMS theme |
| `tabTo()` (`src/test/keyboard.ts`) | Press Tab until an element has focus; fails naming the focused element |
| `fakeFetch` (`src/test/fakeFetch.ts`) | Records requests (method, path, query, JSON or multipart body, headers, credentials) and answers per route; unknown routes answer 404 |
| `contractFixtures.ts`, `ftmSchemaWithSources.ts`, `languages.ts`, `names.ts` (`src/test/`) | Contract-shaped JSON and shared test data |
| `installMicrophone()` (`src/test/microphone.ts`) | A microphone and a `MediaRecorder`, which jsdom lacks: allowed or refused, what it hears (data while recording only with a timeslice), a recorder that cannot be made or started, unplugged; the format it was asked for, how many are still in use and which addresses were not given back |
| `testGoogleSignIn` (`src/test/googleSignIn.ts`) | Stands in for Firebase's Google sign-in in HTTP-level tests |
| `parseWorkflowYaml()` (`src/test/workflowYaml.ts`) | A strict reader for the block-YAML subset the workflows use; throws on anything else |
| `createMockApi()` with `MockControls` (`src/shared/api/mock/createMockApi.ts`) | The mock CMS API, seeded, with failure controls (fail next call, offline, expire session, provider) |
| Feature-local hosts | `src/features/graphemes/components/testHosts.tsx` |

### 2.2 Where a new test belongs

Each rule is tested once, at the lowest layer that can prove it (Git Issue curiouslearning/cl-cms-express-api#133,
decided in #80). This is about new tests; existing ones are not removed for it, and the only test of a behaviour is never
removed. Coverage figures are not used to choose what to cut.

| The rule is about | It is proved in | Not repeated in |
|---|---|---|
| A pure rule (a choice, a count, a wording) | the `model/` spec, through inputs and outputs | the component and page specs |
| What one component shows and does | that component's own spec | the page specs that use it |
| What a page wires together (its data, its parts, success and failure of its calls) | the page's spec, one case per outcome | the cases of the parts |
| Accessibility of a whole page | the accessibility suite (`src/app/a11y*.spec.tsx`) | each page's spec |

A dialog keeps its own axe check in its spec (constitution Principle VI), and a new page is added to the `SECTIONS` list
in `src/test/a11y.tsx`, which the three per-role files `a11y.<role>.spec.tsx` share (section 8); `src/app/a11y.spec.tsx`,
`a11y.library.spec.tsx` and `a11y.forms.spec.tsx` only take checks that are not a sweep over the roles. The last row is about a page's own spec, not about a dialog.

Example, `manifests`: which versions a pin offers (the engine's, newest first, and no other engine's) is
`pinVersions.spec.ts`, once. `ManifestPage.spec.tsx` checks that the pin choice appears, the confirm dialog and the
request sent; it does not repeat each filtering case. Its existing assertion of the option order (newest first)
predates this rule and stays. The same rule asserted in the model spec, the component spec and the page spec is what
this section stops.

## 3. Test inventory by layer

Counts are `it(`, `test(`, `it.each(` and `test.each(` blocks, also with a type argument (`it.each<Role>(`, one
level of nesting such as `it.each<[string, Decoder<unknown>]>(`, and arrow types such as `it.each<[() => T]>(`), found
by grep (`grep -cE '^\s*(it|test)(\.each)?(<(=>|[^<>]|<(=>|[^<>])*>)*>)?\s*[(\`]'`), per file, summed. Counts before 2026-12-15's second
review of PR #34 used the pattern without `(<[^>]*>)?` and missed the blocks with a type argument (11 then). `it.each` rows (the per-role sweep's URLs
in `src/test/a11y.tsx` among them) expand at run time, so Jest reports more tests than these counts; the table's
last row gives how many of the blocks are `it.each` or `test.each`. Until 2026-12-18 the pattern was
`(<[^>]*>)?` and missed an `it.each<…>(` whose type argument holds a `>` (8 then); a type argument nested two levels
deep is still missed (none now). No `.skip`, `.only`, `.todo`,
`xit` or `xdescribe` was found in `src/`.

This table is written by `npm run specs:stamp` at merge time and checked by `npm run specs:check` in CI's `verify`
(Git Issue #137; DEVSPEC section 30.4): each layer's Where cell (the mock row's file count and blocks in `schema/`
included), spec files and blocks, over the spec files git tracks, the Total and the `.each` row. Do not edit its
numbers by hand. The other counts in this document (sections 8 onwards, the "42 case lines" of `test-ci.sh` below)
are still written by hand.

| Layer | Where | Spec files | Blocks (grep) |
|---|---|---|---|
| Feature component, page and model specs | `src/features/<feature>/{components,model,builder,editor,versions}` | 159 | 1791 |
| App-level specs (accessibility, focus, routing, shell, navigation labels, architecture and source rules, theme, start-up, workflows, web image) | `src/app/*.spec.ts(x)` | 27 | 227 |
| App shell layout and error pages | `src/app/layout/`, `src/app/pages/` | 13 | 102 |
| Build output analysis and the spec documents' numbers (chunk graph, prefetch manifest, inline rule, `specs:stamp` and `specs:check`) | `src/build/` | 6 | 71 |
| API client: entry, errors, mode selection | `src/shared/api/*.spec.ts(x)` | 8 | 68 |
| API client: HTTP implementation and DTO decoders | `src/shared/api/http/` | 33 | 373 |
| API client: Firebase Google sign-in | `src/shared/api/firebase/` | 1 | 15 |
| Mock API (the test backend) | `src/shared/api/mock/` (incl. `schema/`, 9 files, 67) | 34 | 457 |
| Shared UI building blocks | `src/shared/ui/` | 27 | 140 |
| Shared hooks and helpers | `src/shared/hooks/`, `src/shared/lib/` | 10 | 44 |
| Test environment and contract fixtures | `src/test/` | 2 | 11 |
| **Total** | | **320** | **3299** |
| Of these, `it.each` and `test.each` blocks (each expands at run time) | | | 220 |

Checks outside Jest:

| Check | Tool | Where |
|---|---|---|
| Lint | oxlint | `npm run lint` |
| Types (app, tests, config) | `tsc -b` | `npm run typecheck` |
| Production build | `tsc -b && vite build` | `npm run build` |
| Chunk graph, start-up size (≤ 150 kB gzip) and no font inlined into a stylesheet | `scripts/initial-js.mjs` using `src/build/chunkGraph.ts` | `npm run size` |
| CI scripts: syntax, shellcheck, self-test (42 case lines by grep), both environment builds | bash, shellcheck, `scripts/ci/test-ci.sh`, `scripts/ci/build.sh` | `ci-scripts` job |
| Workflows: actionlint, zizmor | pinned tools via `scripts/ci/install-ci-tools.sh` | `workflows` job |
| Web image builds | `docker build` (`BUILD_MODE=cms-test`) | `image` job |
| Production smoke in a real browser | `scripts/smoke-prod.mjs` | by hand (section 34) |
| Running web image behaviour | `scripts/web-image/check-server.mjs` | by hand (section 34) |

## 4. How to run

Needs Node `>=22.18` (`package.json` engines; CI uses 22.23.3) and `npm ci`. No API, database, browser or network is
needed for any Jest spec: every spec runs on the mock or the fake `fetch`.

| Command | Runs |
|---|---|
| `npm test` | All Jest specs |
| `npx jest <path>` | One file or folder, e.g. `npx jest src/features/publish` |
| `npm run test:watch` | Jest in watch mode |
| `npm run test:coverage` | Jest with a coverage report (`collectCoverageFrom`: `src/**/*.{ts,tsx}` except specs, `src/test/**`, any `test/` folder, `testHosts.tsx` and `src/main.tsx`, which only calls `boot()` in `src/app/boot.tsx`; `gates.spec.ts` holds this list exactly); fails below 80% statements, branches, functions or lines |
| `npm run lint` / `npm run typecheck` / `npm run build` | Each gate alone |
| `npm run size` | Runs `vite build` again, then checks the chunk graph and the 150 kB initial-JS budget (the argument in `package.json`) |
| `npm run verify` | lint → typecheck → test with coverage (`test:coverage`) → build → size, stopping at the first failure; CI's `verify` job runs it on every pull request (the branch's one full run); locally in the release check and in full local mode (section 6; `CLAUDE.md`, `AGENTS.md`) |
| `npm run specs:check` / `npm run specs:stamp` | Check, or write at merge time, the spec documents' numbers and section 3's table (section 3; DEVSPEC section 30.4) |
| `npx jest --maxWorkers=2 <folder>` | Fast mode: the spec files of the folder a commit touches (section 6) |
| `bash scripts/ci/test-ci.sh` | The CI scripts' self-test (needs `npm ci`; imports Vite) |
| `npm run smoke:prod` | Optional real-browser check (needs Edge or Chrome installed; port 4179) |
| `node scripts/web-image/check-server.mjs --url <base>` | Against a running web container only |

Set `CI=true` to get CI's two Jest workers. Times are formatted in UTC in tests whatever the machine's zone. The full
local run goes in the gate container, `node:22-bookworm-slim` with `git` installed (`env.README.md` section 5).

## 5. CI jobs and triggers

`.github/workflows/ci.yml` runs on pull requests into `main` or `develop` and on pushes to `main`. A pull request into
`develop` runs the same checks, which must be green before a merge into `main` or `develop` (section 6; GitHub does
not enforce it on either branch today). No image is published and no deploy is requested from a pull request
or from `develop`. A newer push to the same pull request cancels the older run; runs on `main` are never cancelled. Workflow-level permissions are empty.

| Job | Trigger | Does | Required check |
|---|---|---|---|
| `verify` | every run | `npm ci`, then `npm run specs:check` (with `--base` the pull request's base; `--require-stamped` into `main` and on a push to `main`), then `npm run verify` with `CI=true` (Node 22.23.3, 20 min) | yes |
| `ci-scripts` | every run | `bash -n` and `shellcheck -x` on `scripts/ci/*.sh`, `scripts/ci/test-ci.sh`, `scripts/ci/build.sh test` and `prod` | yes |
| `workflows` | every run | actionlint and zizmor (offline, min severity low) on `.github` | yes |
| `image` | every run | builds the web image in `cms-test` mode, not pushed | yes |
| `publish-image` | push to `main` only, after the four above | builds and pushes `web:<sha>` (Environment `test`, OIDC) | no (deploy step) |
| `request-test-deploy` | push to `main` only, after `publish-image` | opens the pin pull request on `cl-cms-infra-tofu` | no (deploy step) |

`.github/workflows/dev.yml` runs only by hand and always fails ("The dev environment is not provisioned; nothing was built or deployed…"). The four required
checks are named in `docs/deploy.md`. `src/app/workflows.spec.ts` asserts the triggers, jobs, `needs`, permissions
and concurrency above (section 12).

## 6. What counts as passing

- **Before a commit:** fast mode passes (below). **On the pull request:** CI's `verify` (`npm run verify`) exits 0,
  the branch's one full run; it runs every gate below, the `jest-axe` checks and the size budget included, so no gate
  runs only locally. `npm run verify` exiting 0 means: oxlint reports no error (warnings, such as
  `react/only-export-components`, do not fail it); `tsc -b` reports no error; every Jest spec passes with none
  skipped or focused (`AGENTS.md` forbids `.skip` and `.only`) and coverage is at least 80% on statements, branches,
  functions and lines; `vite build` succeeds; the chunk graph has no cycle
  and no chunk statically imports a lazy one; initial JS is at most 150 kB gzip as Vite reports it.
- **Accessibility:** zero axe violations on every page and dialog checked (section 8). A new page or dialog is
  expected to get a `jest-axe` check (`AGENTS.md` §3).
- **Fast mode** (constitution, "Living Specs (SDAD) and Spec Kit") is the default: the commit runs lint, typecheck
  and the spec files of the folders it touches (`npx jest --maxWorkers=2 <folder>`: each `src/features/<name>`, or the
  file's own folder; `src/app/workflows.spec.ts` for `.github/workflows/`, `src/app/webImage.spec.ts` for the image,
  `src/app/gates.spec.ts` for `package.json` and `jest.config.js`; for any change under `src/`, also the specs that
  read the whole source tree: `src/app/styling.spec.ts`, `architecture.spec.ts`, `fonts.spec.ts`, `startup.spec.ts`
  and `indexHtml.spec.ts`), and its body carries the line
  `Gates (fast mode): <what was run>`. Not `--findRelatedTests`: measured on 2026-12-18, a change to a shared file
  pulls in 78 to 131 of the 250 spec files (`src/shared/ui/page`, `button`, `src/app/theme`, `createMockApi`,
  `transport`), while a folder's own specs are 1 to 38 (specs/143-spec-numbers-fast-flow, research R2). There is no
  full local run at the end of the branch: CI is the full run. A commit that changes only documents runs lint and the
  tests that read those documents (`src/app/docs.spec.ts`, `indexHtml.spec.ts`, `architecture.spec.ts`). **Full
  local mode**, when a person asks for it, runs `CI=true npm run verify` before every commit.
- **A red CI check** is fixed on the branch, one commit per failure, and pushed again; after two fix pushes on the same
  check, or on a flaky or infrastructure failure, the agent stops and tells the person.
- **Spec documents' numbers:** `npm run specs:check` passes (in CI's `verify`): fragments well formed, section 3 as
  counted unless a TESTSPEC fragment is pending, and into `main` no fragment left.
- **A small change** with no feature folder (typos, dependency patches, config, documentation only) runs the same
  gates.
- **A pull request:** the four required checks (`verify`, `ci-scripts`, `workflows`, `image`) are green. A branch is
  reviewed by a reviewer separate from its author before it is pushed and its pull request into `develop` is opened; the
  release pull request from `develop` into `main`, opened only when a person asks for it (meant once each working day),
  gets a light final review, runs CI again (with `specs:check --require-stamped`) and one full local run of `develop`
  in the gate container, both results in its description, and merges only when a person says so (constitution,
  "Development Workflow & Quality Gates").
- **Removed code:** a change that removes code removes that code's tests in the same commit; its pull request says how
  many tests it added and removed, and this document's counts are updated to match (section 3's by the stamp).
- **Coverage:** at least 80% on statements, branches, functions and lines, the API's floor (spec 076). The floor is
  in `jest.config.js` and applies whenever coverage is collected, so `npm run test:coverage` and `verify` fail below
  it; `npm test` and a partial run with no coverage are not held to it. The figures are also recorded in each
  feature's `specs/<###>/test-plan.md` (constitution, "test-plan.md").
- **A finished feature:** its `specs/<###>/test-plan.md` exists with a traceability matrix and a manual checklist
  (constitution). These are written by hand and not checked by any test.

## 7. Current pass count

**Gates on the review assignments pages, slice 1 (Git Issue #62, `specs/062-review-assignments`), in the gate container, 2026-12-30.** `node:22-bookworm-slim`, `git` installed, a fresh `node_modules`: `npm run specs:check -- --base origin/develop` and `CI=true npm run verify` on `75b369b2` passed from end to end: lint, typecheck, 311 of 311 suites and 7258 of 7258 tests; coverage (floor 80%) statements 94.79%, branches 87.88%, functions 96.95%, lines 96.54%; build; initial JS 139.76 kB gzip (budget 150 kB), 92 chunks, no cycles. After the first independent review the full gates were not run again locally: CI runs them on the pull request. On `a6b7bf07`, with the review's fixes and `develop` merged (#184), outside the container after `npm ci`: typecheck, lint, `specs:check` and 4522 of 4522 tests in 128 suites (the features `review-assignments`, `groups` and `manifests`, `src/shared/ui`, `src/shared/api`, `src/test`, and the app's docs, architecture, styling, fonts, start-up and `index.html` specs); the build and the size check were not run again. After the second review, on `10be6398`: typecheck, lint and 4214 of 4214 tests in 90 suites (the feature, `src/shared/api`, `src/test` and the same app specs). The branch adds 71 blocks, with ten new spec files, and removes none.

**Gates on items still to be created (Git Issue #41, slice 3, `specs/191-worklist-placeholders`), in the gate container, 2026-12-30.** `node:22-bookworm-slim`, `git` installed, a fresh `node_modules`: `npm run specs:check -- --base <merge base with develop>` and `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size), on `984ce5d4`, all passing: 305 suites and 7143 tests; coverage (floor 80%) statements 94.91%, branches 88.28%, functions 97.09%, lines 96.54%; initial JS 139.40 kB gzip (budget 150 kB). The commit after it changes documents only. The branch adds 16 blocks, with one new spec file, and removes none.

**Gates on recording in the browser (Git Issue #41, slice 2, `specs/175-worklist-recording`), in the gate container, 2026-12-30.** `node:22-bookworm-slim`, `git` installed, a fresh `node_modules`: `npm run specs:check -- --base origin/develop` and `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size), on `92d5f6d`, after the independent review's findings, all passing: 296 suites and 6948 tests; coverage (floor 80%) statements 94.78%, branches 88.06%, functions 97.02%, lines 96.44%; initial JS 139.28 kB gzip (budget 150 kB). The commit after it changes documents only. The branch adds 26 blocks, with three new spec files, and removes none.

**Gates on the Groups page, slice 1 (Git Issue #65, `specs/065-group-access`), in the gate container, 2026-12-30.** `node:22-bookworm-slim`, `git` installed, a fresh `node_modules`. `CI=true npm run verify` on `5c48e40` (with `develop` merged up to #41, after the fixes of both reviews) passed from end to end: lint, typecheck, 301 of 301 suites, 7053 of 7053 tests, coverage 94.87% statements, 88.2% branches, 97.06% functions, 96.5% lines, the build, and the size step (89 chunks, no cycles; initial JS 139.38 kB gzip, budget 150 kB). The commit after it changes documents only.

**Gates on the role sent with every change of a user (Git Issue #183, `specs/183-expected-role`), after the independent review, in the gate container, 2026-12-30.** `node:22-bookworm-slim`, `git` installed, a fresh `node_modules`, on `000db12` (with `develop` merged in): `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size) and `npm run specs:check`, all passing: 289 suites and 6756 tests; coverage (floor 80%) statements 94.69%, branches 87.81%, functions 96.98%, lines 96.35%; initial JS 139.12 kB gzip (budget 150 kB). The branch adds no block and removes 1.

**Gates on the recording worklist page (Git Issue #41, `specs/041-recording-worklist`), in the gate container, 2026-12-30.** `node:22-bookworm-slim`, `git` installed, a fresh `node_modules`: `npm run specs:check -- --base origin/develop` and `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size), on `4585126` (both reviews' findings fixed, `develop` at `0cf494e0` merged in), all passing:

| Measure | Result |
|---|---|
| Lint | 0 warnings, 0 errors |
| Test suites | 293 passed, 293 total |
| Tests | 6892 passed, 6892 total |
| Coverage (floor 80%) | statements 94.76%, branches 88.01%, functions 97%, lines 96.41% |
| Initial JS | 139.26 kB gzip (budget 150 kB) |

The branch adds 43 blocks, with four new spec files, and removes none.

**Gates on rolling back to the live revision after a later attempt (Git Issue #182, `specs/182-rollback-after-failed-publish`), in the gate container, 2026-12-30.** `node:22-bookworm-slim`, `git` installed, a fresh `node_modules`: `CI=true npm run verify` on `697493e`, after both reviews' fixes and the merge of `develop` (Git Issue #181), passes: lint 0 warnings and 0 errors; 288 of 288 suites, 6701 of 6701 tests; coverage 94.62% statements, 87.66% branches, 96.93% functions, 96.32% lines; initial JS 139.04 kB gzip (budget 150 kB). The commit after it changes documents only. The branch adds 26 blocks and removes none: 288 spec files and 2980 blocks by grep (`develop`: 288, 2954).

**The full gates of Git Issue #40's branch `40-asset-review-status`, 2026-12-30.** `CI=true npm run verify` at `ba0db30`, after the second review's findings and the merge of `develop` with Git Issue #181, in the gate container (`node:22-bookworm-slim`): 289 suites, 6733 tests, all pass; 139.12 kB of the 150 kB startup budget. The commit after it changes only documents.

**Gates on a person's access in the audit log's panel (Git Issue #178, `specs/178-audit-access-panel`), in the gate container, 2026-12-30.** `node:22-bookworm-slim`, `git` installed, a fresh `node_modules`: `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size), after the review's fixes and before the commit of this entry, all passing: 288 suites and 6699 tests; coverage (floor 80%) statements 94.62%, branches 87.66%, functions 96.93%, lines 96.31%; initial JS 139.04 kB gzip (budget 150 kB). The branch adds 8 blocks and removes none.

**Gates on the four fixes from the 29 Dec release review (Git Issue #181, `specs/181-release-review-fixes`), in the gate container, 2026-12-29.** `node:22-bookworm-slim`, `git` installed, a fresh `node_modules`: `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size) and `npm run specs:check -- --base origin/develop`, after both reviews' fixes and before the commit of this entry, all passing: 288 suites and 6675 tests; coverage (floor 80%) statements 94.61%, branches 87.62%, functions 96.92%, lines 96.3%; initial JS 139.05 kB gzip (budget 150 kB). The branch adds 9 blocks and removes none.

**Gates on the small web fixes from the test of `develop` (Git Issue #150, `specs/150-small-web-fixes`), in the gate container, 2026-12-22.** `node:22-bookworm-slim` (Docker Engine under WSL 2), `git` installed, a fresh `node_modules`: `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size) and `npm run specs:check -- --base origin/develop`, on the branch's final head, all passing:

| Measure | Result |
|---|---|
| Lint | 0 warnings, 0 errors |
| Test suites | 267 passed, 267 total |
| Tests | 6151 passed, 6151 total |
| Coverage (floor 80%) | statements 94.5%, branches 87.26%, functions 96.89%, lines 96.24%; `src/build/` 100%, 81.95%, 100%, 100% |
| Initial JS | 138.56 kB gzip (budget 150 kB) |

The branch adds 28 blocks (22 with the fixes, 6 with the review's tests) and removes none, with one new spec file (`inventory/components/PreviewThumb.spec.tsx`): 267 spec files and 2684 blocks by grep (`develop`: 266, 2656).

**Gates on what the next Publish ships, the pinned versions (Git Issue #148, `specs/148-pinned-versions`), in the gate container, 2026-12-22.** `node:22-bookworm-slim` (Docker Engine under WSL 2), `git` installed, a fresh `node_modules`: `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size) and `npm run specs:check -- --base origin/develop`, on the branch's final head, all passing:

| Measure | Result |
|---|---|
| Lint | 0 warnings, 0 errors |
| Test suites | 266 passed, 266 total |
| Tests | 6107 passed, 6107 total |
| Coverage (floor 80%) | statements 94.48%, branches 87.19% to 87.21% (two runs of the same code differed by two branches in `src/features/apps/editor`, which this branch doesn't touch: `DocumentForm.tsx` lines 106 to 110 and `CollectionField.tsx` line 174 are covered or not by the tests' timing), functions 96.89%, lines 96.23%; `src/build/` 100%, 81.95%, 100%, 100% |
| Initial JS | 138.58 kB gzip (budget 150 kB) |

The branch adds 14 blocks (`http/dto.spec.ts` 1, mock `gameManifests.spec.ts` 3 and `revisions.spec.ts` 2, `InventoryPage.spec.tsx` 4, `UploadCards.spec.tsx` 1, the new `ItemLine.spec.tsx` 1 and `model/pinnedBy.spec.ts` 2) and removes 7 (`InventoryPage.spec.tsx` 2, `model/newestVersions.spec.ts` 5 with its module): 266 spec files and 2656 blocks by grep (`develop`: 265, 2649).

**Gates on the spec documents' numbers and fast mode (Git Issues #137 and #143, `specs/143-spec-numbers-fast-flow`), in the gate container, 2026-12-18.** `node:22-bookworm-slim`, arm64, `git` installed (`env.README.md` section 5): `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size) at `6f74872` (T018), all passing:

| Measure | Result |
|---|---|
| Lint | 0 warnings, 0 errors |
| Test suites | 253 passed, 253 total |
| Tests | 5800 passed, 5800 total |
| Coverage (floor 80%) | statements 94.51%, branches 87.26%, functions 96.84%, lines 96.23%; `src/build/` 100%, 81.95%, 100%, 100% |
| Initial JS | 138.40 kB gzip (budget 150 kB) |

At that commit the branch added 56 blocks (81 tests at run time; 63 blocks and 89 tests after the two reviews' fixes, checked in CI): `src/build/specDocs.spec.ts` 29 (47 tests), `specDocsConfig.spec.ts` 5, `specsScript.spec.ts` 21 (28 tests), `src/app/workflows.spec.ts` 1, and removes none. The first run, at `fb4f86d` (T013), failed 2 tests: `src/app/styling.spec.ts` read the " #137" in the headers of `specDocs.ts` and `specDocsConfig.ts` as hex colors; T017 and T018 fixed them.

Gates on syllable and sentence references (Git Issue #114, `specs/114-reference-kinds`), on 2026-12-17, in the gate
container (`node:22-bookworm-slim`, arm64): `CI=true npm run verify` (lint, typecheck, the tests with coverage at two
workers, build and size) after the independent review's fixes, at `ffdb859` (T015), all passing:

| Measure | Result |
|---|---|
| Test suites | 250 passed, 250 total |
| Tests | 5705 passed, 5705 total |
| Coverage (floor 80%) | statements 94.39%, branches 87.36%, functions 96.79%, lines 96.15% |
| Initial JS | 138.40 kB gzip (budget 150 kB) |

The review's fixes added 4 blocks (5 tests): mock `schema/checks.spec.ts` 1 (the API's reference kinds messages),
`cmsOptions.spec.tsx` 2 (a references-only form's error note; a failed syllables or sentences list, an `it.each` of
two), `CmsRefField.spec.tsx` 1 (a language with no syllables or sentences), and removed none. The run before them, at
`1c016f1` (T005), passed with 5700 tests.

19 tests more than the Users page's run: 18 blocks (mock `schema/compile.spec.ts` 1, `schema/references.spec.ts` 3,
`usages.spec.ts` 1; `http/apps.spec.ts` 1; `NodeEditor.spec.tsx` 1, `cmsRefs.spec.ts` 1, `contentFlags.spec.ts` 1,
`ContentVersionStatus.spec.tsx` 1, `cmsOptions.spec.tsx` 3, `CmsRefField.spec.tsx` 4; `usage-list.spec.tsx` 1) and
the new `outdatedSentenceContentJson` fixture in `contractFixtures.spec.ts`. None removed.

Before that, the gates on the Users page's active and deactivated users (Git Issue #117, `specs/117-users-status`), on 2026-12-16, on
the host (macOS, Node 22): `CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and
size) after the second review's fixes (`505a62a`, T025), all passing:

| Measure | Result |
|---|---|
| Test suites | 250 passed, 250 total |
| Tests | 5681 passed, 5681 total |
| Coverage (floor 80%) | statements 94.39%, branches 87.33%, functions 96.8%, lines 96.16% |
| Initial JS | 138.40 kB gzip (budget 150 kB) |

21 tests more than the Home page's run: `UsersPage.spec.tsx` 16 to 31 blocks (a deactivated row's status, time and
role, Reactivate, one change at a time and a failed reactivation, jest-axe with both states; the columns, deactivate,
its focus, the note and re-adding rewritten for a list that keeps deactivated users; after the review of PR #39 (T010
to T013), 8 blocks and 9 tests more: the guard held until the list reloads after a reactivation and a deactivation,
a 409 and a 404 reload the list and another failure does not, Cancel on either confirmation (an `it.each` of two),
jest-axe with the Reactivate confirmation open, and no time when the deactivation time is unknown; after the second
review (T020 to T024), 3 blocks and 4 tests more: focus moves to the row once, not again after a failed load and
"Try again", focus stays where the admin moved it during a slow reload, and a 404 on Reactivate or a 409 on Deactivate
does not reload (an `it.each` of two)), `http/dto.spec.ts` one block (a
user without a status reads as active) and one `it.each` row (an unknown status), mock `curation.spec.ts` one block
(both states listed by email), and the new `deactivatedUserJson` fixture in `contractFixtures.spec.ts`. None removed.

Before that, the
gates on the Home page (Git Issue #111, `specs/111-home-page`), on 2026-12-16, on the host (macOS, Node 22):
`CI=true npm run verify` (lint, typecheck, the tests with coverage at two workers, build and size) after the last code
commit of the review fixes (`c7a3e40`, T025), all passing:

| Measure | Result |
|---|---|
| Test suites | 250 passed, 250 total |
| Tests | 5660 passed, 5660 total |
| Coverage (floor 80%) | statements 94.36%, branches 87.26%, functions 96.8%, lines 96.14% |
| Initial JS | 138.39 kB gzip (budget 150 kB) |

114 tests more than the design system's review run: four new spec files (`HomePage.spec.tsx`, `homeWords.spec.ts`,
`http/home.spec.ts`, mock `home.spec.ts`), Home's URL in the per-role accessibility sweep (`src/test/a11y.tsx`), the new menu, breadcrumb and
`createHttpApi.spec.ts` cases, and the per-file source scans for the new files. None removed; the landing tests now
expect Home at `/`. The review of PR #38 (T016 to T025) added 5 tests (4 blocks, and the empty path back as an
`it.each` row) and removed none; the run before it, at `86f0926`, passed with 5655 tests, and the one before T015
(after `f109a6c`) with 5654.

Before that, the gates on the review fixes of the Curious Learning design system (Git Issue #112, `specs/112-design-system`, T013 to
T023), on 2026-12-16, on the host (macOS, Node 22): `CI=true npm run verify` (lint, typecheck, the tests with coverage at
two workers, build and size) after the last code and document commit (`0245231`, T023), all passing:

| Measure | Result |
|---|---|
| Test suites | 246 passed, 246 total |
| Tests | 5541 passed, 5541 total |
| Coverage (floor 80%) | statements 94.33%, branches 87.16%, functions 96.74%, lines 96.15% |
| Initial JS | 138.29 kB gzip (budget 150 kB) |

84 tests more than the design system's first run: `theme.spec.tsx` runs 66 more (the new contrast pairs, 33 per
scheme), the new `inlineAsset.spec.ts` 7, the new cases of `fonts.spec.ts`, `ColorSchemeSelect.spec.tsx` and
`RouteErrorPage.spec.tsx` 5, and the per-file scans 6 for the two new files. None removed. The start-up stylesheet is
1.74 kB gzip (15.08 kB while font files were inlined).

Before that, the design system's first run (on 2026-12-16, after `23da596`, T011) passed the same steps with 245 suites
and 5457 tests (statements 94.33%, branches 87.15%, functions 96.74%, lines 96.15%; 138.27 kB): four fewer than
`develop`, as `theme.spec.tsx` lost 26 menu-palette rows and the new and changed specs added 22.

Before that, the contract fixtures with every error code (Git Issue #110, `specs/110-error-codes`), on 2026-12-16, in
the gate container (`node:22-bookworm-slim`, Linux), passed the same steps with 244 suites and 5461 tests (statements
94.32%, branches 87.15%, functions 96.74%, lines 96.15%; 138.34 kB).

Before that, the second review's changes of the requirements screens (Git Issue #75, `specs/075-requirements-screens`,
T027 to T030), on 2026-12-15, on macOS, passed the same steps after the last code commit (`9494e8c`, T030) with 244
suites and 5462 tests (statements 94.32%, branches 87.15%, functions 96.74%, lines 96.15%; 138.34 kB).

Before that, the check path (2026-12-15, after `5b025e9`, T021) passed the same steps with 244 suites and 5452 tests
(statements 94.33%, branches 87.17%, functions 96.76%, lines 96.15%; 138.33 kB).

Before that, the requirements screens' first round (2026-12-14, after `4df3ffa`) passed the same steps with 244 suites
and 5412 tests (statements 94.11%, branches 86.95%, functions 96.36%, lines 95.96%; 138.26 kB).

Before that, the review fixes of the work merged on 11 December (Git Issues #44, #46, #47, #53, #76 and #77), with the
fixes asked for in the review of its pull request (#31), passed the same steps with 242 suites and 5363 tests
(statements 92.98%, branches 85.28%, functions 94.86%, lines 94.82%; 138.16 kB).

Before that, the merge of `develop` (Git Issues #44, #46, #47, #53 and #76) into Git Issue #77's branch, on
2026-12-11, passed the same steps with 240 suites and 5298 tests (statements 91.63%, branches 84.05%, functions
93.45%, lines 93.45%; 138.04 kB). The first coverage run of that merge, at load average about 5, failed one test that passed alone three times and in the
rerun above: `PublishPage.spec.tsx`'s "disables the button while publishing" did not see the short-lived
"Publishing…" button.

Before that, the merge of `develop` into Git Issue #53's branch passed the same steps with 239 suites and 5262 tests
(statements 91.54%, branches 83.97%, functions 93.36%, lines 93.37%; 137.91 kB), and #53's own branch at `35583dc`
with 246 suites and 5302 tests (statements 91.1%, branches 83.5%, functions 92.64%, lines 93.09%; 138.03 kB); an
uncapped `npm run verify` on that branch under heavy load had 82 timeouts in 32 suites.

Earlier, the merge of `develop` into Git Issue #46's branch passed the same steps with 237 suites and 5219 tests
(statements 91.48%, branches 83.82%, functions 93.32%, lines 93.34%; 137.91 kB), and #46's own branch at `2850016`
with 248 suites and 5379 tests (statements 91.5%, branches 83.92%, functions 93.29%, lines 93.41%; 138.21 kB).

Git Issue #76 (`specs/076-web-test-gates`, 2026-12-11) ran the tests with coverage on macOS after its last code commit
(`505c066`; later commits change documents only), with `npx jest --coverage --maxWorkers=2`, all passing; its
`test-plan.md` has the full `verify` run at the branch tip:

| Measure | Result |
|---|---|
| Test suites | 233 passed, 233 total |
| Tests | 5099 passed, 5099 total |
| Coverage (floor 80%) | statements 90.99%, branches 83.23%, functions 92.58%, lines 92.95% |

Branches is the closest to the floor. Before it, Git Issue #44 (`specs/044-remove-old-model`) passed the same steps with
231 suites and 5024 tests (statements 91.01%, branches 83.19%, functions 92.61%, lines 92.97%; 137.76 kB of 150 kB);
that removal took away 13 suites and 245 tests. Before that, Git Issue #47 (`specs/047-user-deactivation`) passed the same
steps on an idle machine with 244 suites and 5269 tests (statements 91.06%, branches 83.39%, functions 92.61%, lines
93.07%; 138.03 kB). The suite is sensitive to machine load: run next to another test suite, several app-level specs
time out (#47's first run, at load average 55 to 88, had 14 such timeouts in suites it did not touch).

## 8. Accessibility (R-46, R-02) [auto]

`src/app/a11y.spec.tsx` and the three role files `src/app/a11y.contributor.spec.tsx`, `a11y.user.spec.tsx` and `a11y.admin.spec.tsx` (Git Issue #132; 153 tests in all): axe on the whole app via `renderApp()`. The sweep for a role is one file, defined once in `src/test/a11y.tsx` (`describeAccessibilityFor(role)`), so Jest runs the three side by side with the files that hold everything that is not that sweep (32 tests for each role, 57 for the rest). Those 57 are in three files since Git Issue #172, by screen: `a11y.library.spec.tsx` (the language library, 17), `a11y.forms.spec.tsx` (the editor forms, a content and the language selects' names, 11) and `a11y.spec.tsx` (the others, 29).

- Every section for each role (one of the role files) at these URLs: Languages, a language's
  page (Apps tab), Library on each tab, the Recording worklist (Git Issue #41), a letter's and a word's detail, Content versions, Language assets, Upload
  content, Publish, MCP & developer tools, Game library list, an app, a content, schema versions, one version, UI text
  the activity library with a language tier picked and with a language that has no versions of a game (its check),
  a game's Requirement versions, Home at `/`, Manifests, Groups with an open and a closed group, and Review assignments with one of them, a content version's page and a library snapshot's address (33 URLs; Git Issue #58); and a manifest, opened from the Manifests list
  (its id is made by the mock on first read), for each role (Git Issue #123).
- Editor forms (language new and edit, app new and edit, schema builder, the requirements editor on a book's list,
  new content), not-authorized screens for six role and URL pairs (the requirements editor for a user among them), not-found, sign-in (role picker and Google, in each state, including "not allowed"),
  server unavailable, route error screens (section and page variant, crash and chunk failure).
- The library's detail panel, "Add or upload" and "Edit" dialogs on each tab, delete confirmation, filter bar
  states; User Management; the Audit log with an entry open; the navigation drawer and "Advanced" group; dialogs while open (version notes, a
  confirmation, token reveal, game preview).
- Distinct names for language selects on app and content pages and on Language assets.

Many feature specs also end with a "has no accessibility violations" case for their own dialogs and states.

## 9. Shell, routing, sign-in landing and keyboard (R-01, R-02, R-46) [auto]

| File | Blocks | Checks |
|---|---|---|
| `src/app/App.spec.tsx` | 46 | Shell and routing, `/manifests` opening the Manifests page (Git Issue #123; the old redirect's two cases removed), server unavailable vs signed out, keyboard-only main flows, and whole-app flows over HTTP with `fakeFetch` (session, uploads and refusals) |
| `src/app/routes.spec.tsx` | 9 | Route error boundaries keep header and navigation, Try again, Reload page, keyboard; Firebase SDK download hint |
| `src/app/shell.spec.tsx` | 1 | The lazily loaded shell failing to download |
| `src/app/signInLanding.spec.tsx` | 11 | Where a person lands after sign-in, sign-out and session expiry (mock and Google; the default page is Home at `/`), a late 401 from a previous session |
| `src/app/focus.spec.tsx` | 1 (`it.each`, 10 pages) | The one focus ring (2px, `primary.main`), the menu and account card included, on every keyboard stop of Languages, Content versions, Publish, MCP & developer tools, Users, Audit log, Language library, UI text, Game library and Upload content; the walk reaches a stop inside `main` |
| `src/app/navLabels.spec.tsx` | 3 | Sidebar link, breadcrumb and page heading say the same (Groups and a group, Review assignments and one of them too); Library is the one exception ("Language library") |
| `src/app/layout/AppLayout.spec.tsx` | 9 | Signing out, signed-in person and header |
| `src/app/layout/SideNav.spec.tsx` | 22 | Menu groups and items per role (the Release group: Manifests, Groups, then Publish); Home first with no group label, current only at `/` (Git Issue #111); every item with its icon, none a blank space (`it.each`, three roles), UI text's and Activity library's by name (Git Issue #150); the light menu on paper with its right border, the Jost group labels, the text brand block, the current item on `selectedRow` in `primary.main` with its bar and bold text (spec 112); a sidebar link asks before leaving unsaved edits (spec 077), but a modified or non-primary click is left to the browser (`it.each`, 5 kinds) |
| `src/app/layout/NavDrawer.spec.tsx` | 13 | Narrow-screen drawer on the paper colour, widening, skip link |
| `src/app/layout/TopBar.spec.tsx` | 6 | Top bar: breadcrumb with the bold current crumb, the language picker and the Appearance select |
| `src/app/layout/SidebarUserCard.spec.tsx` | 10 | User card, role in words; on the page colour, initials on `primary.main`, an outlined "Sign out" |
| `src/app/layout/ColorSchemeSelect.spec.tsx` | 9 | The Appearance select (spec 112): its three choices and the system default, switching and storing, a stored choice from the first render, an unknown stored value, storage that refuses to write or to read, the system's dark mode followed, on `/library` too, axe |
| `src/app/layout/breadcrumbs.spec.ts` | 5 | Breadcrumb trail (`/manifests` and a manifest under "Release > Manifests", `/groups` and a group under "Release > Groups", `/review-assignments` and one of them under "Language library > Review assignments", and "Not found" without the permission, Git Issue #62); `/` is the single crumb "Home"; an unknown path (`/nowhere`, `//`, the empty path) is "Not found" |
| `src/app/layout/confirmReload.spec.tsx` | 1 | Reload after the confirmation failed to load |
| `src/app/pages/RouteErrorPage.spec.tsx` | 10 | Route error page; start-up failure page (spec 077), which takes focus on its heading and sets the tab title, and applies a stored dark scheme on its first render (spec 112) |
| `src/app/boot.spec.tsx` | 3 | Start-up (`boot()`): "Loading the CMS…" gives way to the CMS once the data layer is loaded, or to the start-up failure page when it cannot be; a page without the root element is refused |
| `src/app/pages/routeError.spec.ts` | 4 | `describeRouteError` |
| `src/app/pages/reload.spec.ts` | 2 | `reloadPage` |
| `src/app/reviewAssignments.off.spec.tsx` | 3 | Git Issue #62 (R-65), the review flow off: for each staff role no menu item, and "Not found" with its breadcrumb at the list and at one assignment (axe); an API that sends no permission counts as off and is asked for no assignment; both are there where it is on |
| `src/app/reviewer.spec.tsx` | 5 | Git Issue #61 (R-59, R-02), both reviewer roles: they start on `/review` with their own bar, no sidebar and no language picker (axe); every other address leads back to it (`it.each`, 8 addresses, the recording worklist among them); only the session and the review reads are requested; sign-out. Each staff role is sent from `/review` to Home |
| `src/app/pages/LibraryRedirect.spec.tsx` | 5 | Old Graphemes and Words URLs lead into the library (R-13) |
| `src/app/pages/RequirementsRedirect.spec.tsx` | 6 | The retired Asset requirements address opens the activity library with its game, book and language (a language with no versions lands on its check), replacing the history entry; a link with a language and no game opens Language assets; no "POC for CLT-129" (R-27, Git Issue #75) |

## 10. Architecture, source and design-system rules (no R-id; engineering rules) [auto]

| File | Blocks | Checks |
|---|---|---|
| `src/app/architecture.spec.ts` | 13 | Every source file imports other features only through their `index.ts`, dynamic imports included (also with a comment before the specifier); `shared/` imports neither `features/` nor `app/`; a feature's `model/` holds no `.tsx` file, exports no `use…` hook, and imports no React, React DOM, React Router, MUI, shared hooks or its feature's `components/`, and from `shared/ui` types only; the `model/` scans must find the `model/` files (spec 076) |
| `src/app/styling.spec.ts` | 7 | MUI only: no Tailwind, `cn()`, lucide or Radix; no former styling packages or files |
| `src/app/fonts.spec.ts` | 8 | The design's stacks (Fira Sans, Jost on h1 to h3, JetBrains Mono with its ligatures off); exactly the expected weights imported in `src/main.tsx`, and `@fontsource` named in no other source file; the three `@fontsource` dependencies; no font host or own `@font-face` in any file (spec 112) |
| `src/app/theme.spec.tsx` | 17 | Theme tokens, the design's light values and the derived dark ones, WCAG AA contrast in both (`primary.dark`, the secondary button and status labels on the page and the selected row included), the ring, field borders, outline and 0.7-dimmed busy button at 3:1, no menu palette, the attribute scheme selector, component overrides (supports R-46) |
| `src/app/docs.spec.ts` | 8 | `README.md`, `AGENTS.md` and other current docs name the current stack and design system; the README's repository paths exist, it gives no operation count, and its routes are current (spec 077), with `/` as Home (Git Issue #111) |
| `src/app/indexHtml.spec.ts` | 5 | Loading placeholder in `index.html`, product name in the tab title and README |
| `src/app/startup.spec.ts` | 5 | Start-up import graph: declarative router, no screen-specific MUI component, Firebase SDK only behind `import()` |
| `src/app/devServer.spec.ts` | 2 | Dev server on port 5712; `/api` and `/health` proxied to 5713 unless `CMS_API_PROXY_TARGET` is set |

## 11. Build, size and prefetch (no R-id; start-up budget) [auto]

| File | Blocks | Checks |
|---|---|---|
| `src/app/gates.spec.ts` | 4 | `verify` runs lint, typecheck, test with coverage, build, size in that order; the 80% coverage floor; `collectCoverageFrom` is exactly the list in section 4 and `coveragePathIgnorePatterns` is not set (spec files and test helpers are not counted as source); the budget is 150 kB |
| `src/app/prefetch.spec.ts` | 4 | Idle-time `<link rel="prefetch">` hints; never imports code |
| `src/build/chunkGraph.spec.ts` | 4 | Chunk parsing, cycle and lazy-import detection |
| `src/build/prefetchManifest.spec.ts` | 2 | Prefetch manifest |
| `src/build/inlineAsset.spec.ts` | 3 | Font files are never inlined; other assets keep Vite's limit; `vite.config.ts` uses the rule (spec 112) |
| `src/build/specDocs.spec.ts` | 30 (49 tests at run time) | The spec-documents engine on an in-memory repository: fragment format and refusals (date, no full stop, CRLF, unknown document, section 7 entry without a TESTSPEC line), next versions, change logs, trace targets, section 7 entries dated at the top, section 3's rows rewritten, `--base` refusing hand edits (in a document with no fragment too), another issue's fragments refused without `--all`, `--require-stamped` |
| `src/build/specDocsConfig.spec.ts` | 6 | This repository's settings: the four documents and section 7, each layer row (the mock's Where cell computed), the Total, the `.each` row a part of the Total, the block pattern (type arguments nested one level and arrow types), every tracked spec file in exactly one layer |
| `src/build/specsScript.spec.ts` | 26 (33 tests at run time) | `scripts/specs.mjs` in temporary git repositories: usage, no type-stripping warning, git's index read rather than the working tree (an edit not added, an untracked fragment, a document or fragment with changes not added), dry run, stamp then check, wrong counts, hand edits against a base, the old rule, `--require-stamped`, another issue and `--all`, the branch's issue, git missing, outside a repository, untracked files not counted, the date in UTC, the npm scripts, and two branches merged in turn with no conflict |
| `scripts/initial-js.mjs` | n/a | Gate 5 of `verify`, see section 3 |
| `scripts/specs.mjs` | n/a | `npm run specs:stamp` and `specs:check`, see section 3 |

## 12. Delivery: workflows, web image, CI scripts (no R-id; R-45 is the API's) [auto]

| File | Blocks | Checks |
|---|---|---|
| `src/app/workflows.spec.ts` | 26 (41 tests at run time) | Only `ci.yml` and `dev.yml` exist; triggers, required checks, `verify`'s spec-documents step (`--base`, `--require-stamped` into `main` and on a push to `main`), `publish-image` and `request-test-deploy` permissions, Environments and concurrency; `dev.yml` fails closed; Firebase Hosting and CircleCI retired; the YAML reader itself |
| `src/app/webImage.spec.ts` | 19 | `docker/web/Caddyfile` (port 8080, security headers, `/healthz`, `/api` refused, cache rules), `Dockerfile` (pinned digests, Node version matches CI, non-root, health check), `.dockerignore` evaluated as Docker does, `.gitattributes` LF |
| `scripts/ci/test-ci.sh` | 42 case lines | Settings reader matches Vite's `loadEnv`, prod guard, VM path scripts against fakes |

## 13. API client: HTTP, errors, session (R-41, R-01 and per-endpoint ids) [auto]

Each HTTP spec drives one client module over `fakeFetch` and asserts method, path, query, body and the decoded
answer, plus refusals of malformed answers. Fixtures follow the API contract as hand-copied in
`src/test/contractFixtures.ts` (v0.4.0). `src/test/contractFixtures.spec.ts` (6 blocks, one of them the audit log's kinds of record against the contract's enum (Git Issue #171); 61 fixtures, among them `contentItemProvenanceJson` (Git Issue #58), `groupJson` (Git Issue #65), the three of the review assignments (Git Issue #62) and `recordingWorklistJson` (Git Issue #41), among them `languageVersionResultJson` and `languageVersionCreatedJson` (Git Issue #55), among them `schemaProposalJson` (Git Issue #119), `pinnedContentItemJson` (a version two manifests pin, Git Issue #148), `gameManifestJson` and `gameManifestSummaryJson` (with `state` since Git Issue #122, against the snapshot from the API's pull request #156), `outdatedSentenceContentJson`, an outdated sentence reference, and Git Issue #120's `draftContentVersionJson`, `contentWithDraftJson`, `pendingDraftVersionJson` and `proposedContentJson`) validates each one
against its schema in `src/test/contract/openapi-schemas.json`, a committed snapshot of the contract's component
schemas, refuses a broken fixture and any property its schema does not declare (nested and in composed objects too),
and holds the fixtures' `CONTRACT_VERSION` to the snapshot's. The list of fixtures is derived from the fixture
module's exports through a name-to-schema map; an export the map does not name fails the check. The contract's 422
answers (`ContentInvalid`, `SchemaFetchFailed`) point at the generic `Error` schema only, so no 422 body has a schema of
its own to check. The snapshot is
refreshed from an API checkout with `node scripts/contract/refresh-schemas.mjs --api <path>`; it comes from the API's
branch `41-recording-worklist` with `develop` merged in, at `71ddfb97` (Git Issue #41, which adds the worklist's schemas), and then from `62-review-assignments` at `2f781370` then `62-review-assignments-gate` at `b300bdbc` and `62-review-assignments-slice2` at `a3e71494` (Git Issue #62). It holds Git Issue #55's
`LanguageVersionResult` with its review's `matched`, `needsChoice`, `pendingDraft` and `supersededDraftId`, a draft
summary's `source` and the version source `generated`, and carries Git Issue #120's content `drafts` and `proposed`,
`DraftContentVersion` and a version's draft status, Git Issue #114's five reference kinds
and Git Issue #121's game manifest schemas. `GameManifestEntry`'s problem items declare only `code`, so `gameManifestJson` has no
`pinned-version-missing` problem; `http/gameManifests.spec.ts` reads one with its `kind` and `itemId`. Its `Error` enum lists every code the API sends, so the error fixtures
(`schemaFetchFailedJson`, `contentInvalidJson`) are checked with their own codes and nothing is set aside.

| File (`src/shared/api/`) | Blocks | R-ids |
|---|---|---|
| `errors.spec.ts`, `revisionErrors.spec.ts`, `schemaErrors.spec.ts` | 8, 16, 10 | R-41, R-32, R-34, R-23 (`proposalReplacedOf`, Git Issue #119), R-22 (`engineLinkedOf`) |
| `createApi.spec.ts`, `ApiProvider.spec.tsx`, `launchUrl.spec.ts`, `schemaUrl.spec.ts` | 12, 4, 5, 3 | mock or HTTP mode selection; R-20, R-22, R-62 |
| `googleSignIn.spec.ts`, `firebase/firebaseGoogleSignIn.spec.ts` | 10, 15 | R-01 |
| `http/transport.spec.ts`, `http/decode.spec.ts`, `http/dto.spec.ts`, `http/createHttpApi.spec.ts` | 28, 6, 30, 3 | R-41 (error envelope, network errors, 401, request ids); R-53 (`dto.spec.ts`: a content version's `pinnedBy` in order, absent read as none, a malformed one refused; Git Issue #148); R-56 (`dto`: a content's drafts and a version's draft status, defaulted for an older API); R-57 (`dto`: a language version's result, a missing item's kind and every kind's count checked; `createHttpApi`: the new call among the members) |
| `http/session.spec.ts` | 17 | R-01 |
| `http/users.spec.ts`, `http/tokens.spec.ts` | 6, 4 | R-03, R-04; R-59 (`users`: a reviewer's languages sent and read, the role the page showed sent with every change (Git Issue #183), and the languages) |
| `http/review.spec.ts` | 3 | R-59 (the languages, a page of assets and the games, field for field) |
| `http/languages.spec.ts`, `http/stateMachines.spec.ts`, `http/languageApps.spec.ts` | 10, 2, 10 | R-06 to R-09, R-07, R-29, R-30 (Git Issue #124: the list's `manifest`, present, null or left out, an unknown state refused) |
| `http/library.spec.ts`, `http/libraryDto.spec.ts`, `http/graphemes.spec.ts`, `http/phonemes.spec.ts`, `http/syllables.spec.ts`, `http/words.spec.ts`, `http/sentences.spec.ts` | 15, 20, 17, 4, 4, 10, 3 | R-63 (`library`: a worklist page field for field, one of an API without `toCreate`, its filters sent only when set; Git Issue #41); R-10 to R-14 (`libraryDto`: snapshot items of type `ui_text`, R-14, R-47; `library`, `libraryDto`: media drafts, their accept and discard, Git Issue #83, R-58; the recordings' list and an upload's note, Git Issue #39, R-60; review states, their history and an API without them, Git Issue #40, R-61) |
| `http/slugs.spec.ts`, `http/uploads.spec.ts` | 4, 24 | R-16, R-18 (the schema notice, Git Issue #119) |
| `http/content.spec.ts` | 19 | R-17, R-19, R-20; R-66 (one version and its provenance, for one language; Git Issue #58) |
| `http/apps.spec.ts`, `http/schemas.spec.ts`, `http/schemaDto.spec.ts` | 25, 9, 5 | R-22 to R-24 (R-22: the engine link; R-23: the schema proposal, Git Issue #119); R-56 (`apps`: `?draft=true`, `?proposed=true`, accept and discard with no body); R-57 (`apps`: the language version's POST with only the fields given, its choices among them) |
| `http/requirements.spec.ts` | 17 | R-26 to R-28: every call (`get`, `versions`, `version`, `save`, `activate`, `log`, `check` for a game and a book, `dryRun`, `importFile`, `languageAssets`), a book's path, the decoders' defaults and refusals |
| `http/revisions.spec.ts` | 18 | R-32 to R-34 (Git Issue #122: the drop reason `manifest-in-development`) |
| `http/uiTexts.spec.ts` | 6 | R-47 to R-49 |
| `http/activityLibrary.spec.ts` | 6 | R-21 (the tree, an engine, a game's and a book's language tier, refusals) |
| `http/gameManifests.spec.ts` | 18 | R-52, R-53, R-55 (the list, a manifest with `include=checks` decoded field for field, packs as parts, a gone pin and an unknown problem code, adding, removing and moving a pin with `expectedVersion`, a malformed answer refused, `MANIFEST_CHANGED` kept with its code; Git Issue #116: creating, renaming and describing, deleting with a 204, switching and retitling a game, ordering; Git Issue #122: the state read and an unknown one refused, promoting and moving back with the shown version, the cross-check refusal with its games) |
| `http/groups.spec.ts` | 5 | R-64 (the list and a group field for field, an unknown status, purpose or state refused, each change with the version shown, a refusal's code kept) |
| `http/reviewAssignments.spec.ts` | 8 | R-65 (Git Issue #62: a page with the filters that are set, one assignment and the people, an unknown state, checklist or verdict refused, an item's files on the API only (a recording elsewhere stays, without an address), who answered and an API that does not say, what changed since its review and an API that does not say, what each change sends, a refusal's code and the field of a 400) |
| `http/auditLog.spec.ts` | 4 | R-54 (a page field for field with every filter sent; unset filters left out, an unknown kind of entry or record kept; Git Issue #178: a change of a person's access with either side null, an unknown role kept, none from an older API, each wrong shape read as none) |
| `http/home.spec.ts` | 6 | R-51 (the summary field for field, the drop reason `manifest-in-development` (Git Issue #122), an unavailable preview and nothing live, an unknown app problem code kept, a malformed answer refused, an API error) |

## 14. Mock API, the test backend (supports all web R-ids) [auto]

`src/shared/api/mock/` specs check that the mock keeps the rules the UI specs rely on (seed data, conflicts,
references, versions). They test the mock, not the API.

| Files (blocks) | R-ids |
|---|---|
| `createMockApi.spec.ts` (40), `db.spec.ts` (10), `fakeGoogle.spec.ts` (4) | R-01, R-02 and general |
| `lexicon.spec.ts` (25), `library.spec.ts` (35), `phrases.spec.ts` (10), `usages.spec.ts` (5, with a syllable's and a sentence's usages and delete refusal, and the API's `REFERENCED` wording for all five kinds) | R-10 to R-14; `library.spec.ts`: the media drafts, the seeded one, accept and discard (Git Issue #83, R-58), and the audio versions (Git Issue #39, R-60), and the review states, their rules and filter (Git Issue #40, R-61) |
| `languageApps.spec.ts` (15) | R-29, R-30, R-55 (Git Issue #122: an Apps tab change refused with `MANIFEST_IN_QA` while the language manifest is in QA, also before it is made; Git Issue #124: the list is the language manifest, each write raises its version and names who made it, a removed game leaves with its title and comes back at the end with its default title, a change on the Manifests page shows; the three override-row cases removed with the rows) |
| `apps.spec.ts` (34, with the engine link rules and an app's delete taking its proposed documents), `schemas.spec.ts` (18, with the schema proposals and a replaced one's 409), `contentVersions.spec.ts` (21; Git Issue #120, R-56: drafts kept apart from versions, never live or served and read with `draft`, a proposed document listed only with `proposed`, read only as its draft and kept to its app, made a content by an accept (409 once a person's document took its name) and gone after a discard or a delete, accept with its 409s and 404, accept re-checked with 422, no draft counted for a schema version or its activation, discard), `seedApps.spec.ts` (6, the seeded pending drafts and proposed documents, Feed The Monster's among them, and Git Issue #55's Hindi and Haitian Creole letters: a ready check and a missing one), `languageVersion.spec.ts` (9; Git Issue #55, R-57: what the target library lacks counted per type with nothing stored, the same-key fill with the sound by its letter and phoneme, a dry run, a proposed document reused, the draft on the target document of that name, the refusals, editors only; the review: every pairing and a shared slug needing a choice, the waiting draft named and the replaced one given, a sound's slashes, its phoneme from the source language and a deleted item never matched; Git Issue #170: a choice taken before the match and a wrong one refused), `schema/*.spec.ts` (9 files, 67; `cms-syllable` and `cms-sentence` byte for byte, their resolution and outdated flags) | R-22 to R-24 |
| `review.spec.ts` (9) | R-59 (only the languages an admin gave, none for a reviewer nobody added, assets paged by text in the API's order on any machine, the live revision's games only: not an edit since, after a Publish and a rollback, none when nothing is live, each role refused the other's reads, staff refused, a reviewer refused everything else) |
| `curation.spec.ts` (19) | R-04 (tokens, with their expiry, from one reading of the clock); R-03 (user ids, deactivation and re-adding, active and deactivated users listed with their status, no change to one's own role; 7 cases); R-59 (a reviewer's languages kept, cleared for staff, refused; the setting off, where some can still be taken away; a change on a role or languages the user no longer has; tokens ended on becoming a reviewer or staff; a deleted language gone from every list) |
| `revisions.spec.ts` (34) | R-32 to R-34, R-55, R-66 (Git Issue #58: a Publish records what each language was made from, a rollback keeps its target's record, an upload its checksum and role. Git Issue #182: a rollback to the live revision accepted once a later attempt exists, refused while a publish runs, which the history lists. Git Issue #148: Publish ships the language manifests' games that ship, with the versions they pin as the live ones; a new upload only once a pin moves to it; a game switched off or with a problem not shipped; the preview by the same rule. Git Issue #122: a language manifest in Development skipped with its drop reason, the shipped QA ones made Production) |
| `requirements.spec.ts` (6) | R-28 (a language's asset set as the API answers it: the checks of the language manifest's games that ship and `published`; the letters live content points at, by key, with their files' bytes; 404 for an unknown language); R-27 (`check`: no list, the active list rule by rule, 404 for an unknown game, book or language) |
| `uiTexts.spec.ts` (13) | R-47 to R-49 |
| `activityLibrary.spec.ts` (6) | R-21 (tree order, unset-up nodes, details, lists in force, 404s) |
| `gameManifests.spec.ts` (25) | R-52, R-53, R-19, R-55 (Git Issue #148: each content version's `pinnedBy` in the list's order, none on an unpinned one, a moved pin, a new upload pinned by nothing; one language manifest per language made on first read, list order, the pins and newer versions, adding with `ENTRY_EXISTS`, removing, moving a pin with `UNKNOWN_VERSION`, `PIN_WRONG_SLOT` and no bump for the same pin, `MANIFEST_CHANGED` with the current version, a pinned version's delete refused with `VERSION_IS_PINNED`; Git Issue #116: creating a study manifest, `LANGUAGE_PURPOSE`, `LANGUAGE_RETIRED` and an unknown language, renaming with no bump when nothing changes, deleting and `LANGUAGE_MANIFEST`, switching and retitling a game, ordering and an order that misses a game; Git Issue #122: the seed's three states, a later language and a new manifest in Development, every change of a manifest in QA refused with `MANIFEST_IN_QA` before the version, Production kept on a change, promote and move back with the version kept, the refusals in the API's order with `details.state` and `details.games`, contributors refused, promote and move back answered without the per-game checks as the API does) |
| `groups.spec.ts` (9) | R-64, R-52 (list order, codes unique among closed groups too, one manifest per language, no language manifest, the version checked before "closed", a closed group refusing only what would change it, 400 for an id that is not a UUID, a listed manifest not deleted, contributors only read) |
| `reviewAssignments.spec.ts` (13) | R-65, R-61 (Git Issue #62: the order and the filters, the made title and the checks, what is left out, the field of what can't be assigned, the review state an answer sets, what changed since its review until it is answered, changed or deleted content, the same answer twice and from the next reviewer, a skip that names a recording, the reviewer only, a cancelled one, a done one that is not cancelled, an empty change, no names for a contributor, who may filter by `me` only) |
| `worklist.spec.ts` (13) | R-63 (Git Issue #41: what the library counts as missing audio, phonemes left out, by type then text; a letter's unrecorded sounds, an item gone once recorded; a game's need first, from its rules with recordings, and what they ask for beyond the library, as a number and as lines still to be created, texts too long for a rule left out; a letter needed for its sound's phoneme; no need for a rule already met, a text too long or a recording a rule only warns about; which recording waits, not a picture; the API's order; 404 and 400) |
| `auditLog.spec.ts` (3) | R-54 (newest first, paged, admins only; person, kind of record and time as the API filters, 400 for an unknown kind of record; Git Issue #178: an entry for each change of a person, by id and with the access before and after, none for a refused one) |
| `home.spec.ts` (8) | R-51 (the counts, rows in code order without retired languages, library and UI text counts as their own endpoints give them, app problems and short checks, the live revision, a running publish and the preview, nothing live, a session needed) |

## 15. Shared UI, hooks and helpers (R-46 and supporting) [auto]

- `src/shared/ui/` (27 files, 140 blocks): `audio-file-field` 3 (Git Issue #41: a refused file, the form's own problem, the name of the file it holds), `badge` 5, `button` 8, `card` 2, `confirm` 9 (a confirmation without a description says its title once; Git Issue #150), `content-text` 3, `dialog` 6 (a hidden description 1 px),
  `filter-bar` 7, `form-dialog` 1 (nothing closes it while it saves; Git Issue #62), `input` 4, `layout` 4 (hidden text 1 px by 1 px; Git Issue #150), `list-detail` 7, `load-failure` 6 ("Trying again…" while pending, focus kept on the page without scrolling, not inside a dialog or alert dialog), `local-time` 4, `media-file` 15 (Git Issue #39: a kept recording),
  `native-select` 2, `notice` 1, `page` 8, `pager-button` 2 (Git Issue #62: nothing at the end of a list, with the focus kept), `section-card` 8, `status-chip` 6, `table` 6 (a cell as the row header; with a label, the scroll container a region in the tab order; the scroll container positioned, so hidden text stays in it, Git Issue #150), `textarea` 1, `titled-panel` 2 (Git Issue #62), `toaster` 4,
  `unsaved-changes` 12 (leave guard, marked Back entry, spec 077; leaving after a save replaces the marked entry, a second Back while asking (jsdom only), Discard on the first entry, no browser prompt after Discard, Discard after a reload on the guard's entry and after Forward onto a leftover one), `usage-list` 4.
- `src/shared/hooks/` (4 files, 16): `useAsync` 6 (`reload()` resolves when the load settles), `useLanguageNames` 3, `usePickableLanguages` 5 (R-07),
  `useStateMachine` 2 (R-07).
- `src/shared/lib/` (6 files, 28): `format` 9, `manifestLabels` 3 (every purpose, every state with its tone, "the CMS"; R-52, R-55), `media` 9 (R-11 limits), `stateConfig` 3, `text` 3, `fileText` 1.
- `src/test/jsdom-environment.spec.tsx` (5): the custom environment's globals and nwsapi fixes; `src/test/contractFixtures.spec.ts` (6) is in section 13.

## 16. Feature `auth` (R-01, R-02, R-46) [auto]

| File (`src/features/auth/`) | Blocks | Checks |
|---|---|---|
| `components/SignInPage.spec.tsx` | 16 | Role picker (mock) and Google sign-in, refusals, "not allowed" |
| `components/SessionProvider.spec.tsx` | 14 | Session check, expiry, sign-out |
| `components/guards.spec.tsx` | 10 | `RequireSession`, `RedirectIfSignedIn`, `RequireRole` |
| `components/ServerUnavailable.spec.tsx` | 6 | Server-unavailable screen (R-46) |
| `model/permissions.spec.ts` | 13 | Role permissions, Review assignments left out for each staff role without `canUseReviewAssignments` (Git Issue #62), reviewers editing nothing and having no menu (Git Issue #61), the Release group holds Manifests, Groups, then Publish (Git Issues #123 and #65), navigation groups, role names (R-02) |
| `model/outage.spec.ts` | 4 | Why the session check failed, in plain words |
| `model/sessionInfo.spec.ts` | 5 | `readSessionInfo`; `canAddReviewers` (Git Issue #61) and `canUseReviewAssignments` (Git Issue #62) kept only when true |
| `index.spec.ts` | 1 | Feature entry stays start-up-light |

## 17. Feature `current-language` (R-07, R-13) [auto]

| File | Blocks | Checks |
|---|---|---|
| `src/features/current-language/components/LanguageSelector.spec.tsx` | 17 | Pickable languages (not retired), fallback to English, remembered choice, lists reload on change and on return to the tab, not on navigation |
| `src/features/current-language/model/currentLanguage.spec.ts` | 7 | `pickLanguage`, browser storage |

## 18. Feature `languages` (R-06, R-07, R-08, R-09, R-29, R-30) [auto]

| File (`src/features/languages/`) | Blocks | Checks |
|---|---|---|
| `components/LanguagesPage.spec.tsx` | 25 | List, filters, delete after confirmation, delete disabled with games (R-09), the refusal for a language with recordings (Git Issue #39, R-60) after a question that does not call it empty (Git Issue #181), picker kept in step; focus on the status filter after a delete, on "Add language" after the last, none after a refused delete (Git Issue #150) |
| `components/LanguageForm.spec.tsx` | 20 | Create and edit on a page of its own, return path, not-found page (R-06) |
| `components/LanguageRowActions.spec.tsx` | 19 | One action per allowed transition from the API config, retire confirmation, 409 refusal, seed from template (R-07, R-08) |
| `components/LanguagePage.spec.tsx` | 8 | A language's page |
| `components/LanguageAppsTab.spec.tsx` | 58 | "Play draft" for every role, in QA too, not on a removed app (R-20, Git Issue #57); see apps and problems, hide and show, remove and re-add, rename and reset, reorder (R-29, R-30); Git Issue #124: the language manifest named with its version and state and linked, no controls while it is in QA, a re-added app at the end with its default title; the saves checked in the mock's language manifest (R-55); Git Issue #150: "Goes live" only on an app that is on, a not-published one included |
| `model/appOrder.spec.ts`, `model/appRows.spec.ts`, `model/problemText.spec.ts` | 6, 11, 2 | App order, rows (Git Issue #124: `canReset`, a removed or re-added app with its default title, a reset keeping its place; Git Issue #150: "Goes live" only for an app that is on, published or not), problems in plain words (R-29, R-30) |
| `model/languageRules.spec.ts`, `model/statusFilter.spec.ts`, `model/statusTone.spec.ts` | 4, 3, 2 | Form rules, status filter, status tone (R-06, R-07) |

## 19. Feature `library` (R-10, R-11, R-12, R-13, R-14, R-58, R-60, R-61) [auto]

| File (`src/features/library/`) | Blocks | Checks |
|---|---|---|
| `components/LibraryPage.spec.tsx` | 53 | Header and tabs, the link to the recording worklist for every role (Git Issue #41, R-63), filter bar, table (a row's "Draft waiting" and its filter, Git Issue #83; its review state, that filter, and a state set in the panel, which can take the row out of the filter and empty the last page, Git Issue #40), add or upload, edit, delete (R-10, R-13, R-58, R-61) |
| `components/LibraryPage.keyboard.spec.tsx` | 5 | The library by keyboard alone (R-46) |
| `components/AssetDetail.spec.tsx` | 19 | Detail panel, where used, its hidden status line 1 px (Git Issue #150) (R-12, R-13) |
| `components/AssetMediaDrafts.spec.tsx`, `model/mediaDrafts.spec.ts` | 8, 4 | An AI client's picture or recording waiting for review: in words with its file, accept, discard (confirmed), a contributor without buttons, a refusal with Reload, axe (Git Issue #83, R-58) |
| `components/AssetRecordings.spec.tsx` | 10 | Every recording listed when opened, the served one in words, one from before versions, a letter's in its sounds' order with no two names alike, none, no uploader, following a removal, a failed load, one recording's review apart from the others' and the item's, whose change it says, a draft and a running save kept while the list is hidden (Git Issue #40, R-61), axe (Git Issue #39, R-60) |
| `components/AssetReviews.spec.tsx` | 20 | The item's state, when it was set and "Changed since its review"; the history read only when opened, by a person or a token; a state with a comment, a comment alone, the two refusals at the field, a failed save and a failed load, a contributor without names or form, axe; what is typed during a save, a draft kept over closing, one review for two presses, messages that go with an edit, an item gone (404) or changed (409) with "Reload", the item or the recordings kept with the draft when that fails, a draft about content read again since, a history longer than its page, none of it about this item (Git Issue #40, R-61) |
| `components/AssetActions.spec.tsx` | 10 | Edit and delete actions, referenced refusal (R-12) |
| `components/AssetAudio.spec.tsx`, `components/PlayButton.spec.tsx` | 14, 4 | Recordings: attach, replace, remove (it says the recording is kept), play (R-11), with a note, kept when typed during an upload (Git Issue #39, R-60) |
| `components/AddAssetDialog.spec.tsx`, `components/EditAssetDialog.spec.tsx` | 12, 8 | Add and edit dialogs; adding cannot be closed or sent twice while it runs, and no type's edit dialog closes while it saves (Git Issue #200) (R-10) |
| `components/PhonemeForm.spec.tsx`, `components/SyllableForm.spec.tsx`, `components/SentenceForm.spec.tsx` | 7, 5, 5 | Per-type forms (R-10) |
| `components/AssetFilterBar.spec.tsx`, `components/AssetTable.spec.tsx` | 11, 6 | Filters (the "Drafts" and "Review" selects) and table text, with the "Draft waiting" badge and its axe check (R-13, R-58, R-61) |
| `components/SnapshotAction.spec.tsx` | 5 | Take a snapshot (R-14) |
| `components/SnapshotPage.spec.tsx` | 4 | One snapshot's facts and items, nobody named to a contributor, an unknown address, a failure (Git Issue #58) (R-14, R-66) |
| `model/libraryParams.spec.ts`, `model/assetTypes.spec.ts`, `model/assetRules.spec.ts`, `model/duration.spec.ts`, `model/rowText.spec.ts`, `components/useAudioPlayback.spec.tsx` | 12, 3, 4, 2, 1, 5 | URL state, tabs, field rules, durations, playback |

## 20. Feature `graphemes` (R-10, R-11) [auto]

| File (`src/features/graphemes/`) | Blocks | Checks |
|---|---|---|
| `components/GraphemeForm.spec.tsx` | 9 | Letter form in a page or a dialog |
| `components/GraphemeImage.spec.tsx` | 7 | Letter picture (R-11) |
| `components/SoundsSection.spec.tsx` | 20 | A letter's sounds and recordings (R-10, R-11), with a note (Git Issue #39, R-60) |
| `model/graphemeRules.spec.ts` | 3 | Field rules |

## 21. Feature `words` (R-10) [auto]

| File (`src/features/words/`) | Blocks | Checks |
|---|---|---|
| `components/SegmentBuilder.spec.tsx` | 12 | Ordered segments |
| `components/WordForm.spec.tsx` | 8 | Word form in a page or a dialog |
| `model/segments.spec.ts`, `model/wordRules.spec.ts` | 12, 7 | Auto-fill, spelling check, tags in NFC |

## 22. Feature `inventory` (R-17, R-19, R-20) [auto]

| File (`src/features/inventory/`) | Blocks | Checks |
|---|---|---|
| `components/InventoryPage.spec.tsx` | 33 | No "Asset requirements" button (Git Issue #75); load failure with retry, tree by engine and core, notes, no version actions for contributors, "Pinned by" the manifests that pin each version (none on an unpinned one, a moved pin marking the older version, no badge moving after a delete (nor appearing on the version left when the newest, unpinned, is deleted), every name of a badge that names three in a tooltip on hover and keyboard focus and as its description; Git Issue #148), offline switch, delete a version with a second confirmation when live, a pinned version's refusal naming one, two or no manifests (`it.each`, 3 cases; Git Issue #123), a book's "core · <n> lang" counting languages, no two version or preview buttons with one name (Git Issue #150) (R-17, R-19) |
| `components/CacheableControl.spec.tsx` | 4 | Offline switch (R-17) |
| `components/ItemLine.spec.tsx` | 3 | The "Pinned by" badge in the neutral grey tone, not green: a pin is not a promise that the version ships (Git Issue #148) (R-53); the delete and notes buttons name the version's game, a book's with its engine (Git Issue #150) (R-46); a version's number links to its page (Git Issue #58) (R-66) |
| `components/VersionPage.spec.tsx` | 7 | An upload's id, role and checksum with no email, "Not recorded", each language's snapshot link and review states with its items read when asked, 50 to a page and no pager for one page, a rollback, an unknown address and a failure (Git Issue #58) (R-66) |
| `components/NotesDialog.spec.tsx` | 5 | Version notes and orientation (R-17, R-19) |
| `components/PreviewThumb.spec.tsx` | 1 | The preview button names the version's game (Git Issue #150) (R-20, R-46) |
| `model/buildTree.spec.ts`, `model/pinnedBy.spec.ts` | 8, 2 | Tree building, each language counted once in "<n> lang" for an engine and a core, `gameTitle` (Git Issue #150); the "Pinned by" badge's words and tooltip, one to five manifests (Git Issue #148; `newestVersions.spec.ts`, 5 blocks, removed with its module) |

### 22.1 Feature `activity-library` (R-21; R-17, R-19, R-26 to R-28 read only) [auto]

| File (`src/features/activity-library/`) | Blocks | Checks |
|---|---|---|
| `components/ActivityLibraryPage.spec.tsx` | 39 | The tree with kinds, counts and "Not set up"; empty and failed loads with "Try again"; the pick in the address and `aria-current`; focus moves to the detail heading after a pick (scrolled to when stacked), not on the first load from the address, not to the previous node's heading while loading, and stays on the picked link when the details fail or name nothing; no data-changing control for any role; an engine's settings, versions (none marked "Next Publish", Git Issue #148) and list in force; a book's own list; a language tier's app, problems and library check with its failing-items toggle; no list, no check, a failed check, unknown nodes (404 or 400); a detail load failure with "Try again"; a language tier's link to its language assets (with the tier's game) for each role, none when the tier names nothing (Git Issue #75); the check path: "Check a language" on a game for each role and on a book, focus on the opened node's heading (a language with no versions, named by its code when the list doesn't have it, and a tier) with the history entry replaced, a failed language list with "Try again", a language with no versions checked per rule, a tier with no app checked, an unknown language, a failed check with "Try again", axe with the picker and the check (R-27, Git Issue #75); axe with nothing and with a tier picked (R-21, R-02, R-46) |
| `model/activityLibrary.spec.ts` | 10 | Reading and writing the pick, tier labels, list wording, requirement-versions and language-assets links (with the game and book), the requirements check read as the library check, app problem, failed-check and status wording |

The page is also in the per-role accessibility files `a11y.<role>.spec.tsx`, `navLabels.spec.tsx`, `breadcrumbs.spec.ts`, `prefetch.spec.ts`,
`permissions.spec.ts` and `SideNav.spec.tsx`.

## 23. Feature `preview` (R-20) [auto]

| File | Blocks | Checks |
|---|---|---|
| `src/features/preview/components/PreviewDialog.spec.tsx` | 17 | Title without a channel (spec 044), sandboxed game frame (without the site's origin, so without its microphone; Git Issue #41), console (its waiting line upright), Running and Error states, 25-second hung watchdog, unavailable preview |
| `src/features/preview/components/DraftPreviewDialog.spec.tsx` | 3 | A draft preview (Git Issue #57): its note, another gameplay document with focus kept, axe, the reason a game cannot be played |
| `src/features/preview/model/previewLog.spec.ts` | 12 | Console log model |

## 24. Feature `upload` (R-16, R-18, R-26) [auto]

| File (`src/features/upload/`) | Blocks | Checks |
|---|---|---|
| `components/ReserveCards.spec.tsx` | 6 | Reserve engine and core slugs; a slug's format checked before the "permanent" question, engine and core (Git Issue #150) (R-16) |
| `components/UploadCards.spec.tsx` | 21 | Upload forms, required icon for language packs, one upload at a time, link to requirement versions, the success message that a new version waits for a manifest's pin, its language named from the languages list when the answer has no name (Git Issue #148), Languages called a page (Git Issue #150), the schema note (R-18, R-23, R-26) |
| `components/UploadPage.spec.tsx` | 5 | The page: loading, its five cards in order, cards filled from the loaded slugs, a reserved core slug preselected, a failed load as an alert (spec 076) and its "Try again" (spec 077) |
| `model/uploadRules.spec.ts` | 17 | Upload rules; the API's slug rule, `slugProblem` (Git Issue #150; R-16); requirements note after an engine or book upload (R-26); schema note after an engine upload (R-18, R-23) |

## 25. Feature `apps` (R-22, R-23, R-24, R-56, R-57, R-62) [auto]

| Area (`src/features/apps/`) | Files (blocks) | Checks |
|---|---|---|
| Pages | `AppListPage` 8, `AppFormPage` 14, `AppDetailPage` 16, `EngineLinkCard` 14, `SchemaViewer` 3 | App list with its engine, create and edit (name, URL), detail, the engine link: see, link, move, unlink, refusals, which app took the engine still said when the reload after it fails (R-22) |
| Schema builder | `SchemaBuilderPage` 33, `builder/SchemaBuilder` 7, `builder/NodeEditor` 15, `builder/ImportDialog` 8, `builder/useSchemaCheck` 5 | Builder tree, every type (a reference's five kinds), definitions, live checks, versions and saving, JSON Schema import (R-23) |
| Schema versions | `SchemaVersionsPage` 4, `SchemaVersionPage` 5, `versions/ActivationPanel` 6, `versions/ActivationHistory` 1 | Version list and view, activation blocked by missing content versions, history (R-23) |
| Content | `ContentFormPage` 47, `ContentsTable` 24, `ValidationIssues` 3, `editor/DocumentForm` 16, `editor/CmsPickerWidget` 24, `editor/CmsRefField` 15, `editor/cmsOptions` 16, `editor/schemaTools` 15, `editor/templates` 3, `editor/formSettings` 2 | Gameplay documents, form and JSON tabs, CMS pickers for letters, words and recordings, strict references (syllables and sentences included) (R-24); a draft opened read only, accepted, discarded, the focus afterwards, a proposed document reviewed and reloaded on its newer draft after a 409, axe over the whole page with a draft shown, and a draft address without one; the table's draft mark and proposed documents (R-56); the language version section offered to editors on a live version only, and the created draft opened (Git Issue #55, R-57), or only announced once the editor has left the page (Git Issue #170) |
| Content versions | `versions/ContentVersionHistory` 8, `versions/ContentVersionStatus` 6, `versions/ContentVersionSwitcher` 6, `versions/DraftReview` 9, `versions/LanguageVersionPanel` 18 | Version for another schema version, flags, re-resolve (R-24); drafts named in the history without "Create version from this", the draft note and the "Draft, not live" region with Accept, Discard behind a confirmation, the refusals (a proposed document whose name was taken said plainly), "Reload" on its own callback, wrapping and axe (the confirmation over the whole page) (R-56); another language's version: the languages offered, the check with the focus on its result, the missing items by type, Create draft only when ready, the result cleared on a change, no language, a 422, axe (Git Issue #55, R-57); a late answer or refusal dropped after a change of language or name, the fields disabled while creating and the selects during any request, a select per item that needs a choice with the choices sent, kept for a new check and forgotten with the language, no Create draft while something is missing, a create that stored nothing and one refused (Git Issue #170) |
| Models | `appRules` 4, `engineLink` 4, `cmsRefs` 5, `cmsSources` 13, `contentFlags` 3, `contentRules` 3, `drafts` 5, `languageVersion` 8, `documentIssues` 6, `documentText` 2, `definition/nodes` 3, `definition/rows` 3, `definition/tree` 7 | Rules behind the above |

42 files, 417 blocks.

## 26. Feature `requirements` (R-26, R-27, R-28) [auto, partial]

| File (`src/features/requirements/`) | Blocks | Checks |
|---|---|---|
| `components/LanguageAssetsPage.spec.tsx` | 19 | A language's asset set, download estimate, each published app's check with failing items, whether Publish ships it, the link back to the activity library (to the game's or book's tier it came from, kept when another language is picked), the pointer to "Check a language" on the activity library (Git Issue #75), axe (R-28) |
| `components/RequirementVersionsPage.spec.tsx` | 11 | Every version newest first with the active one marked, source, note, rule count and author; "Show rules"/"Hide rules"; an admin activates after confirming (Cancel changes nothing) and the log shows it; no "Activate" or "Edit list" for a user or a contributor; the waiting ZIP version note; no versions; a load failure; a book's description; the link back to the activity library for a game and a book; axe with rules shown and the confirmation open (R-26, R-02, R-46; Git Issue #75) |
| `components/RequirementsBuilderPage.spec.tsx` | 10 | The builder: an empty list for a game with nothing saved; axe; the dry run of an unsaved list against a picked language, per rule, nothing saved (R-27); "Import a file" is a button that opens the file picker and imports the chosen file; leaving at once while nothing is edited; its own links ("Versions", "Back to the activity library"), a sidebar link and browser Back ask before leaving unsaved edits (Cancel stays, Discard leaves); saving opens the versions page and one Back returns to the builder (R-26, spec 077, Git Issue #75) |
| `model/requirements.spec.ts` | 3 | Origin text, waiting version (R-26) |

Requirement versions are also in the per-role files `src/app/a11y.<role>.spec.tsx` and the editor in `src/app/a11y.forms.spec.tsx` (§8). `RequirementTables.tsx` is covered
through the versions page (its rules table) and the builder (its dry-run table). Partial: the builder's download and
its individual rule fields have no case of their own. The Asset requirements page (`RequirementsPage`) is removed (Git Issue #75).

## 27. Feature `publish` (R-32, R-33, R-34) [auto]

| File (`src/features/publish/`) | Blocks | Checks |
|---|---|---|
| `components/PublishPage.spec.tsx` | 26 | What is live, publish with confirmation, failed publish explained (R-32, R-34) |
| `components/PublishHistory.spec.tsx` | 49 | Preview against the live revision, history, rollback and its banner, the live revision offered with its reason after a later attempt, also while it runs and when the live row is not loaded, and nothing asked when something changed meanwhile or the editor left, with the buttons' state and the focus around that check (Git Issue #182) (R-33, R-34) |
| `model/publishOutcome.spec.ts`, `model/rollbackOutcome.spec.ts`, `model/previewWords.spec.ts` | 13, 17, 5 | Outcome and failure wording, the later attempt, its reason and what changed meanwhile (Git Issue #182), "has no uploaded pack", the drop reason "its language manifest is in Development" (Git Issue #122) (R-32 to R-34) |
| `index.spec.ts` | 1 | Feature entry stays start-up-light |

## 28. Feature `tokens` (R-04) [auto]

| File | Blocks | Checks |
|---|---|---|
| `src/features/tokens/components/TokensPage.spec.tsx` | 9 | Endpoint text (`/api/mcp`, bearer only), create (name required), shown once and copied, the edit hints, upload-only for contributors, delete own, admins see all grouped by owner |

## 29. Feature `users` (R-03, R-59) [auto]

| File | Blocks | Checks |
|---|---|---|
| `src/features/users/components/UsersPage.spec.tsx` | 31 | Load failure with retry, the columns (with Status), list with role (in words) and note, add (the form empties after), change role (rollback on failure), deactivate after confirmation (the user stays listed as "Deactivated" with Reactivate) with focus on the row's Reactivate after, a deactivated row's status in words, time and role as text, Reactivate after its confirmation (same account, role and note; focus on the row's Deactivate), Cancel on either confirmation sends nothing and returns focus, the guard held until the list has reloaded (reactivate and deactivate), a 409 on Reactivate or a 404 on Deactivate reloads the list (the swapped button focused, the actions usable again) and another failure, or the other action's status, does not, focus moves to the row once and only if the admin has not moved on, no time when it is unknown, jest-axe with the Reactivate confirmation open, one reactivation at a time and a failed one (the row stays deactivated), jest-axe with active and deactivated users, one add or deactivation at a time ("Deactivating…" and every Deactivate `aria-disabled` meanwhile), never says "Remove", the note on re-adding, re-adding brings back the same id, adding an active email shows the error, one's own row shows the role as text and "You" with no controls |
| `src/features/users/components/UsersPage.reviewers.spec.tsx` | 24 | Git Issue #61 (R-59): the languages asked for a reviewer level only and sent with it, none sent for staff, changed in a dialog (axe) which stays open with the reason on a failure, staff changed to a reviewer without languages, the least width of the Role column's content, a reactivation keeping the languages; a deleted language the reviewer did not have left out of what is saved; no reviewer level where the server has them switched off, and its refusal shown; a change between staff and reviewer asked first both ways, and not between the two reviewer roles; a role or languages changed on a row that is out of date refused, with the reason and the real role shown and the languages dialog closed, focus on the row's action, "Reactivate" for one deactivated; a language another admin took away, or one deleted, while the dialog was open not given back: the reason and the real list in the dialog, and a second save that works; the dialog closed with the reason when the users cannot be loaded again; a save cancelled out of that succeeds, fails or is refused as out of date leaves the dialog open now and its ticks alone, the failure said in a message with the API's reason, and the same reviewer's dialog opened again sends no stale save; focus lost with "Change languages" when a cancelled save finds the reviewer deactivated goes to the row's action (Git Issue #181); the list loaded again after any failed role change |

## 30. Feature `manifests` (R-36, old model) [auto]

Removed by spec 044 with the feature (42 blocks). The new `manifests` feature of R-52 and R-53 is §31.2.

## 31. Feature `ui-text` (R-47, R-48, R-49) [auto]

| File (`src/features/ui-text/`) | Blocks | Checks |
|---|---|---|
| `components/UiTextPage.spec.tsx` | 18 | The English list with spaces shown, the import preview and import, adding (the dialog then the string's edit dialog, focus on its text field after a save with Enter from the Key field; Git Issue #150), editing and deleting strings and translations, placeholders, recordings, the states and their filter, approving, the audit and its counts, the download, contributors reading only, a contributor's empty texts saying an editor imports the file and an editor's keeping the import (Git Issue #150), axe on each state (R-47 to R-49, R-02, R-46) |
| `model/uiText.spec.ts` | 10 | Rows in the English order, the states' labels and tones, `?show=`, placeholders, counts, reading the English file and refusing what isn't one, the empty texts for an editor and a contributor (Git Issue #150) (R-47, R-48) |

The page is also in the per-role accessibility files `a11y.<role>.spec.tsx`, `navLabels.spec.tsx`, `breadcrumbs.spec.ts`, `prefetch.spec.ts`,
`permissions.spec.ts`, `SideNav.spec.tsx` and `TopBar.spec.tsx` (no language picker on it).

### 31.1 Feature `home` (R-51) [auto]

| File (`src/features/home/`) | Blocks | Checks |
|---|---|---|
| `components/HomePage.spec.tsx` | 14 | The heading, description and header links for every role with no data-changing button; loading; the failure with "Try again"; no languages; the four counts and their links, each described by its number and note; the attention list, each link's own name and href, nothing to attend to; the Publish card (live, rollback, next publish; nothing live, a running publish, the preview unavailable with the rest shown); the readiness table's cells in words with the language as the row header, a long code on one line, every language retired; axe loaded, empty, and in the light and dark schemes (R-51, R-02, R-46) |
| `model/homeWords.spec.ts` | 19 | `countCards` (the unread languages named), `attentionItems` (order, words, links, no publish item without one or while a publish runs, the app id in link names when a title repeats in a language, a first publish, UI text gaps, a check without a reason, empty), `problemWords` for every code, `publishWords` (live, missing time and size, nothing live, running, nothing to publish, the preview unavailable), `readinessRows` (words for failed parts, English, left out of the audit, zero totals; percentages rounded down, 29, 57 and 58 of 100 exact), `checksCell` |

The page is also in the per-role accessibility files `a11y.<role>.spec.tsx`, `App.spec.tsx` and `signInLanding.spec.tsx` (Home at `/`),
`breadcrumbs.spec.ts`, `prefetch.spec.ts`, `permissions.spec.ts` and `SideNav.spec.tsx`.

### 31.2 Feature `manifests` (R-52, R-53, R-55) [auto]

| File (`src/features/manifests/`) | Blocks | Checks |
|---|---|---|
| `components/ManifestsPage.spec.tsx` | 13 | Two panels (Git Issue #116): one panel below `lg` (1200px), the list or the chosen manifest, and both from it; the list grouped "Language manifests" then "Other manifests", each row a link with its language and purpose, and the prompt to choose one; a deep link with its row current, another one opened without reading the list again, and Back; the failure with "Try again"; no manifests (no prompt); contributors' read-only line and none for editors. "New manifest": an editor creates a pilot manifest (the purposes offered, no retired language), which opens current in the list; an empty name sends nothing; a refusal stays in the dialog, and nothing closes it while it saves (Git Issue #62); none for contributors. Git Issue #122: each row's state in words after its name. axe on the page, a manifest, and on `document.body` with the dialog open (R-52, R-55, R-02, R-46) |
| `model/listingGroups.spec.ts` | 3 | The groups a refused delete names, a malformed one left out, null for any other failure (Git Issue #65) |
| `components/ManifestPage.spec.tsx` | 63 | The header (the purpose chip, "<language> (<code>) · Version <n> · changed") and the published note (a study manifest not published); each game's position, pins, newer version, shipping state, problems (a gone pin, an unknown code) and check; the cross-check notice and its link; the games table in its own scroll region "Games table"; no games; an unknown id; the failure with "Try again"; the mock's English manifest; a pinned version that is gone. An editor moves a pin (versions newest first, confirm, the answer shown), cancels, gets a refusal (a version whose files are not stored yet in plain words, any other with the API's reason), a `MANIFEST_CHANGED` (the manifest and the versions read again, no second change and the table kept while it does), no second request while one change runs, versions that fail to load; adds a game and sees none left; removes a game after a destructive confirm, or cancels. Git Issue #116: renames and describes the manifest (the header and the list follow; an empty name and nothing changed send nothing; `MANIFEST_CHANGED`; a refusal keeps the dialog open with what was typed and the reason); deletes a study manifest after a destructive confirm (back to the list without it, focus on the list), stays on another manifest chosen while the delete ran, cancels, and sees no delete on a language manifest; switches a game off and on; a write answered 404 shows that the manifest doesn't exist and reads the list again; retitles a game and brings back its default title, and a refusal keeps the dialog open; moves a game up and down with focus kept, also when two games have one title; the "Language library assets delivered" card (counts by type, what the manifest's games are short of, the games not checked, nothing missing and every game checked, only "no asset set yet" when the language has none, read again after a change, the failure with "Try again" keeping the games). Contributors get no control. Git Issue #122: the state chip beside the purpose chip; promoting and moving back after their confirmations (the header and the list follow, focus on the other action), Cancel sends nothing, neither on Production nor for contributors, the cross-check refusal listing the games with the language assets link, nothing to promote, a state changed meanwhile read again, the manifest read again after a change so an answer without the checks does not blank the chips, a refusal cleared as the next change starts; a manifest in QA offers an editor no change and says why, a language manifest in Development is skipped by the next Publish, `MANIFEST_IN_QA` on a change read again. axe on the page, and on `document.body` with each confirmation and dialog open (R-53, R-52, R-55, R-28, R-02, R-46) |
| `model/manifestWords.spec.ts` | 5 | Part names, every problem's words and an unknown code, shipping and check chips, the cross-check count and sentence (R-52, R-53) |
| `model/manifestStates.spec.ts` | 6 | Git Issue #122: the promote and move back confirmations (a language manifest and another), the cross-check refusal by title with an unknown game and no details, nothing to promote and any other reason, what the next Publish does in each state, the QA lock's sentence (R-55, R-32) |
| `model/pinVersions.spec.ts` | 3 | The versions a part may pin: same engine, same book, the manifest's language, newest first (R-53) |
| `model/manifestList.spec.ts` | 2 | The list's groups: language manifests first, each in the API's order; an empty group left out (R-52) |
| `model/deliveredAssets.spec.ts` | 4 | The asset set counted by type in the library's order; the short rules of the manifest's own games only, and its games checked and not checked; the mock's English answer matched by app id; a switched-off game not checked even when the language's app list checks it (R-28, R-53) |

The pages are also in the per-role accessibility files `a11y.<role>.spec.tsx`, `App.spec.tsx`, `breadcrumbs.spec.ts`, `prefetch.spec.ts`,
`permissions.spec.ts` and `SideNav.spec.tsx`.

### 31.3 Feature `audit-log` (R-54) [auto]

| File (`src/features/audit-log/`) | Blocks | Checks |
|---|---|---|
| `components/AuditLogPage.spec.tsx` | 33 | The list (columns, order, outcome in words), where an email, an operation and a time may wrap and the region that scrolls, 50 a page with Next and Previous in the address, the page number of the entries on screen while the next page loads, dimmed rows that open nothing by mouse or keyboard while a page or a filter's entries load (axe; Git Issue #181), a page past the last, nothing recorded, a failed load with "Try again", not for a user or a contributor with no request sent; person (deactivated ones too) and kind of record, days and a day half typed, a day left unfinished, days reversed, back to page 1, nothing matching and a filtered load that failed with "Clear filters", people that could not load; a change, a token's change, a publish with every manifest and a failed rollback in the panel, focus by keyboard only, closed with "Close" or Escape with focus back on the row, scrolled into view on a narrow screen when a person opens it, neither focus nor scroll when Back opens it again, one step of history for an entry picked twice, loading while its page loads, an entry not on the page; focus on the filters when the button pressed goes away; a change of a person's access in words with its closing sentence (axe), a language gone from the CMS and an unknown role as sent, no request for languages when there are none, codes when their names can't load (Git Issue #178); the person named by email in the "Person" fact (Git Issue #200) |
| `model/auditParams.spec.ts` | 7 | Reading and writing the address, values the API would refuse read as no filter, the page's offset, real days from 2000 to 2100 only, whole local days in the request, what counts as filtered |
| `model/auditParams.zone.spec.ts` | 1 (`it.each`, 3 days) | The whole local day in `America/New_York`, the days of both clock changes included, as literal instants |
| `model/entryText.spec.ts` | 7 | What a change did to a person's access and one side of it in words (Git Issue #178); the words for kinds of entry, kinds of record (every one the API takes), the line beside them, outcomes and how a change was made, with unknown values as sent |

The page is also in `a11y.spec.tsx`, `focus.spec.tsx`, `navLabels.spec.tsx`, `permissions.spec.ts` and `SideNav.spec.tsx`.

### 31.4 Feature `review` (R-59) [auto]

| File (`src/features/review/`) | Blocks | Checks |
|---|---|---|
| `components/ReviewPage.spec.tsx` | 11 | An asset reviewer's letters with picture, players and "No recording", another kind and language, paging with focus kept and the range in one polite live region, a shorter list going back to its last page, repeated players numbered, row headers, an empty kind, no control that changes anything; a game reviewer's published games with their versions, none published; both roles without a language, and a failed read with "Try again"; axe (R-59, R-46) |

### 31.5 Feature `worklist` (R-63) [auto]

| File (`src/features/worklist/`) | Blocks | Checks |
|---|---|---|
| `components/WorklistPage.spec.tsx` | 29 | The unrecorded items with their links; what is missing, who needs it and the sound whose draft waits, in the answer's order; a sound's label in the language's script with its IPA; the announced count, never that of the view before; the filters in the address; pages of 50 and a page past the end; nothing left, no match, a failed read, a game no longer switched on; another language clears the filters without a request for the old game; an upload takes the word off the list and focus goes to the heading, a letter stays for its other sound, a cancelled one changes nothing; after an upload the first page, also from the last row of the last page, and no second upload meanwhile; a list that cannot be read again; a failed attempt reads the list again; no upload for a contributor; what each game needs, a check that could not run, a game without a list, no game, why the number not in the library can differ from the lines; what is to be created comes first, in words, on page 1 only, counted apart, without "Add" for a contributor; "Add" creates the item with the line's tag and lists it to record, a 409 or 403 stays in the dialog, which cannot be closed while it creates, focus comes back on Cancel, and an audio that was not saved (Git Issue #41, slice 3) (R-63, R-11) |
| `components/UploadRecordingDialog.spec.tsx` | 16 | The file and its note go to the item or the letter's sound; no file, another type or over 5 MB sends nothing; a failed upload keeps the file, the note and the focus and does not mark the file; no change and no closing while it uploads; a recording made there is sent with its note and kept after a failed upload, the last of a file and a recording is what is sent, nothing is while it records, a file chosen while the browser waits for an answer ends the attempt, a recording is sent beside a clean file field, and no new recording while it uploads (Git Issue #41, slice 2); "Cancel", the close button and Escape ask before they discard a recording that was not uploaded, or one being made, and ask nothing without one (Git Issue #200) (R-63, R-60) |
| `components/RecordField.spec.tsx` | 13 | On the fake microphone: record, stop, listen, with focus on the one button and each change announced, the running time not; a new recording replaces the last when it is stopped; the stop near 5 MB; the microphone going away; nothing recorded; a refusal and another try, also with an earlier recording, when only the refusal is said; the recorder's format and timeslice; the recording's address given back; the microphone let go on stop, when the recorder cannot be made or started, on leaving and when given after it; disabled; a browser that cannot record, or only MP4 (R-63) |
| `model/worklistParams.spec.ts` | 3 | The view in the address, unknown values read as unset; the link to an item's panel (R-63) |
| `model/toCreate.spec.ts` | 1 | A line and its button in words: the number, the tag, the longest text (R-63) |
| `model/recorder.spec.ts` | 4 | The format to record in, WebM or Ogg, none for MP4 only; a file the upload accepts; why the microphone was refused, in words (R-63) |

The page is also in the per-role accessibility files `a11y.<role>.spec.tsx`.

### 31.6 Feature `groups` (R-64) [auto]

| File (`src/features/groups/`) | Blocks | Checks |
|---|---|---|
| `components/GroupsPage.spec.tsx` | 12 | The list with its codes, what each group gets and "Closed"; the note that groups don't reach phones yet on the list, on a group and when the list fails; the search; a failed list tried again, no groups, an unknown id and an address with no id; "New group": made and opened with its toast and focus, one request for two submits, not closed while it saves, both fields checked before sending, a long code refused, the permanent code and the hint against people's details, a taken code, not offered to a contributor |
| `components/GroupPage.spec.tsx` | 28 | The group's facts and languages, no manifests, copying the code and a refused clipboard, a contributor's view; the name and description (saved in the list too, nothing sent when nothing changed, the description trimmed, a refusal kept in the dialog, a group changed or closed by someone else read again with the typed text kept, and kept too when it can't be loaded again, not closed while it saves); giving a manifest (what is offered, what it takes the place of, none left, a failed list, a refusal that reads the list again, a changed group with the choice kept, also when it can't be loaded again, not closed while it saves), taking one away with its confirmation, and one no longer listed; one change at a time; close and reopen with focus, stale and refused |
| `model/groupCode.spec.ts` | 2 | What a code may be |
| `model/groupWords.spec.ts` | 3 | What the number of languages means, the search, which manifests can be given |

A refused manifest delete is in `ManifestPage.spec.tsx` (63 blocks) and `model/listingGroups.spec.ts` (§31.2). The page is also
in the per-role accessibility files `a11y.<role>.spec.tsx`, `breadcrumbs.spec.ts`, `prefetch.spec.ts`, `permissions.spec.ts`
and `SideNav.spec.tsx`. What it looked like in a browser is in `specs/065-group-access/test-plan.md`.

### 31.7 Feature `review-assignments` (R-65) [auto]

| File (`src/features/review-assignments/`) | Blocks | Checks |
|---|---|---|
| `components/AssignmentsPage.spec.tsx` | 15 | The reader's own first, everyone's, the filters, nothing assigned, a contributor's view without names, a page past the end, a failed list tried again; "New assignment": the count, what is sent, what is missing at its field with the focus, a refusal at its field with the typing kept, only what changed since its review, what "Audio only" cannot clear, "Assign" waiting for the count, at most 500 items, what was left out, and the focus on the new assignment's title |
| `components/AssignmentPage.spec.tsx` | 35 | Answering: both questions saved and the next item with the focus, what an answer needs, an item saved in part that comes round again, the only item left saved in part, no skip after a status was set, the typing kept across items, an item that changed, an assignment cancelled meanwhile, a deleted item, nothing left; the way back asks before it discards answers, and a click for a new tab doesn't; while answers are saved nothing is typed, no other item opens and one request is sent; only changed answers are sent; an answered recording that was removed doesn't stop the other check, and what is not saved of it can be discarded; after an item changed the answer it had is sent again; an item that changed since its last review, which says so until it is answered, also with the answer it had, asks again when nothing is chosen, says what the checklist cannot clear, has nothing to save once a comment is taken out or a cleared answer had the stored one, and is counted at the end; an answer not saved that is cleared as its item or recording changed meanwhile; a recording that can't be played here; read only for anyone else, and once the reviewer can't review; the change dialog with a refusal, cancelling with the focus after it, no cancelling of a done one, also of one finished meanwhile, an address of no assignment |
| `components/ItemList.spec.tsx` | 4 | One tab stop, the arrow keys, Home and End, keys with a modifier left alone, scrolled to the item shown, and only the changed row rendered again |
| `model/answers.spec.ts` | 4 | What is written against what was answered, what an answer needs, which answers a check takes, what is said to be not saved |
| `model/assignmentParams.spec.ts` | 3 | The view in the address, by who reads it; unknown values read as unset |
| `model/assignmentWords.spec.ts` | 5 | Progress, what the last save says, an item's state, the questions, the next item with work left |

The pages are also in the per-role accessibility files `a11y.<role>.spec.tsx`, `navLabels.spec.tsx`, `breadcrumbs.spec.ts`,
`prefetch.spec.ts`, `permissions.spec.ts` and `SideNav.spec.tsx`. What they looked like in a browser is in
`specs/062-review-assignments/test-plan.md`. The mock has the review flow on, so all of these see the pages; the off state,
the server's default, is in `src/app/reviewAssignments.off.spec.tsx` (§9), the mock's `reviewAssignments.spec.ts` and
`http/dto.spec.ts`.

## 32. Requirement coverage

"Not served" means the PRD gives the web app no part in it; see the API repo's TESTSPEC.md.

| R-id | Where it is tested in the web app |
|---|---|
| R-01 | `auth` (§16), `signInLanding.spec.tsx`, `App.spec.tsx` (§9), `http/session.spec.ts`, Google sign-in specs (§13) |
| R-02 | `auth/model/permissions.spec.ts`, `guards.spec.tsx`, `SideNav.spec.tsx`, role cases in feature specs, not-authorized screens in `a11y.spec.tsx` |
| R-03 | `UsersPage.spec.tsx` (§29), `http/users.spec.ts` (`status=all`), `http/dto.spec.ts` (the user id, the status and its absence), mock `curation.spec.ts` (deactivation, both states listed, no change to one's own role), `contractFixtures.spec.ts` (`userJson`, `deactivatedUserJson`) |
| R-04 | `TokensPage.spec.tsx` (§28), `http/tokens.spec.ts` |
| R-05 | Not served (web hides these actions by role; the 403 for bearer tokens is API-side) |
| R-06 | `LanguagesPage`, `LanguageForm`, `LanguagePage` specs (§18), `http/languages.spec.ts` |
| R-07 | `LanguageRowActions.spec.tsx`, `LanguageSelector.spec.tsx`, `usePickableLanguages`, `useStateMachine`, `http/stateMachines.spec.ts` |
| R-08 | `LanguageRowActions.spec.tsx` (seed from template) |
| R-09 | `LanguagesPage.spec.tsx` (delete, disabled with games, the reason and confirmation wording), `languageRules.spec.ts` |
| R-10 | `library`, `graphemes`, `words` (§19 to §21), HTTP library specs |
| R-11 | `AssetAudio`, `PlayButton`, `GraphemeImage`, `SoundsSection`, `shared/lib/media.spec.ts`, `shared/ui/media-file.spec.tsx` |
| R-12 | `AssetDetail`, `AssetActions`, mock `usages.spec.ts` (syllables and sentences included), `usage-list.spec.tsx` |
| R-13 | `LibraryPage`, `AssetFilterBar`, `libraryParams`, `LanguageSelector`, `LibraryRedirect` |
| R-14 | `SnapshotAction.spec.tsx`, `SnapshotPage.spec.tsx`; `http/libraryDto.spec.ts` (snapshot items of type `ui_text`) |
| R-15 | Not served (MCP only) |
| R-16 | `ReserveCards.spec.tsx`, `uploadRules.spec.ts` (the slug's format, Git Issue #150), `http/slugs.spec.ts` |
| R-17 | `CacheableControl`, `NotesDialog` (orientation), `InventoryPage`, `http/content.spec.ts`; read only in `ActivityLibraryPage.spec.tsx` |
| R-18 | `UploadCards.spec.tsx` (the upload cards for editors only, Git Issue #83), `uploadRules.spec.ts`, `http/uploads.spec.ts`, upload flows in `App.spec.tsx`, mock `createMockApi.spec.ts` (403 for a contributor) |
| R-19 | `InventoryPage` (notes, delete one version, second confirmation, a pinned version refused naming its manifests), mock `gameManifests.spec.ts` (`VERSION_IS_PINNED`), `NotesDialog`, `http/content.spec.ts`. Removing superseded versions: no web screen, by decision (#78, 2026-12-28), not automated |
| R-20 | `PreviewDialog.spec.tsx`, `DraftPreviewDialog.spec.tsx`, `previewLog.spec.ts`, `http/content.spec.ts` (previews), `launchUrl.spec.ts`; "Play draft" in `LanguageAppsTab.spec.tsx`. The game in a real frame, and on a phone, is not automated |
| R-21 | `ActivityLibraryPage.spec.tsx`, `model/activityLibrary.spec.ts` (§22.1), `http/activityLibrary.spec.ts`, mock `activityLibrary.spec.ts`, `a11y.<role>.spec.tsx` |
| R-22 | `AppListPage`, `AppFormPage`, `AppDetailPage`, `EngineLinkCard`, `model/engineLink`, `http/apps.spec.ts`, `schemaErrors.spec.ts`, mock `apps.spec.ts` |
| R-23 | Schema builder, versions and activation specs (§25; the upload's proposal in `SchemaBuilderPage.spec.tsx`), `http/schemas.spec.ts`, `schemaErrors.spec.ts`, mock `schema/*` and `schemas.spec.ts`; the upload's schema note in `uploadRules.spec.ts` |
| R-24 | Content, editor and content-version specs (§25), `http/apps.spec.ts` |
| R-25 | Not served |
| R-26 | `RequirementVersionsPage.spec.tsx` (versions, rules, activation, change log), `RequirementsBuilderPage.spec.tsx` (saving, import, leaving), `http/requirements.spec.ts`, `requirements/model/requirements.spec.ts`, `uploadRules.spec.ts`, `UploadCards.spec.tsx` (link only); the dry run: `RequirementsBuilderPage.spec.tsx`. The list in force, read only: `ActivityLibraryPage.spec.tsx` |
| R-27 | Fully met for every role: any pickable language, with or without versions, and each tier: `ActivityLibraryPage.spec.tsx`, `model/activityLibrary.spec.ts` (§22.1), `http/requirements.spec.ts` and mock `requirements.spec.ts` (`check`), `a11y.<role>.spec.tsx`; an unsaved list's dry run: `RequirementsBuilderPage.spec.tsx`; the old address: `RequirementsRedirect.spec.tsx`. The trial per-rule check screen is removed (Git Issue #75) |
| R-28 | `LanguageAssetsPage.spec.tsx`, `http/requirements.spec.ts`, mock `requirements.spec.ts`; one app's check in `ActivityLibraryPage.spec.tsx`. Referenced syllables and sentences in a language's asset set (Git Issue #114) are covered by the API's tests only: the mock's seed points at letters only |
| R-29 | `LanguageAppsTab.spec.tsx`, `appRows`, `problemText`, `http/languageApps.spec.ts`, mock `languageApps.spec.ts` |
| R-30 | `LanguageAppsTab.spec.tsx`, `appOrder.spec.ts`, `appRows.spec.ts` and mock `languageApps.spec.ts` (Git Issue #124: the Apps tab changes the language manifest only) |
| R-31 | Not served |
| R-32 | `PublishPage.spec.tsx`, `publishOutcome.spec.ts`, `http/revisions.spec.ts`, `revisionErrors.spec.ts` |
| R-33 | `PublishHistory.spec.tsx` (preview), `previewWords.spec.ts` |
| R-34 | `PublishHistory.spec.tsx` (history, rollback), `rollbackOutcome.spec.ts` |
| R-35 | Not served (spec 044) |
| R-36 | Not served (spec 044); `/manifests` is now R-52's page |
| R-37 | Not served (spec 044) |
| R-38 | `TokensPage.spec.tsx` (tokens only; the MCP server is API-side) |
| R-39, R-40 | Not served |
| R-41 | `errors.spec.ts`, `http/transport.spec.ts`, `decode`, `dto` and every HTTP spec's refusal cases; feature specs that show the server's message |
| R-42 | Not served (web shows who-and-when fields; not a web requirement) |
| R-43 | Not automated (no test asserts the absence of learner data) |
| R-44, R-45 | Not served |
| R-46 | `a11y.spec.tsx`, `a11y.library.spec.tsx`, `a11y.forms.spec.tsx` and `a11y.<role>.spec.tsx` (§8), `focus.spec.tsx`, `routes.spec.tsx`, `ServerUnavailable.spec.tsx`, keyboard specs, `theme.spec.tsx` contrast; Git Issue #150: hidden text 1 px (`layout`, `dialog`, `table`, `AssetDetail`), a confirmation read once (`confirm`), focus after a language is deleted (`LanguagesPage`), buttons that name their game (`ItemLine`, `PreviewThumb`) |
| R-47 | `UiTextPage.spec.tsx` (§31: import, strings, translations, placeholders, recordings), `model/uiText.spec.ts`, `http/uiTexts.spec.ts`, mock `uiTexts.spec.ts` |
| R-48 | `UiTextPage.spec.tsx` (states, filter, approving, the audit), `model/uiText.spec.ts`, `http/uiTexts.spec.ts`, mock `uiTexts.spec.ts` |
| R-49 | `UiTextPage.spec.tsx` (the download), `http/uiTexts.spec.ts` (the file taken as sent), mock `uiTexts.spec.ts` |
| R-50 | Not served (content copy is API only) |
| R-52 | `ManifestsPage.spec.tsx` (the grouped list, creating a manifest), `ManifestPage.spec.tsx` (the header, renaming, describing and deleting), `model/manifestWords.spec.ts`, `shared/lib/manifestLabels.spec.ts`, `model/manifestList.spec.ts` (§31.2), `http/gameManifests.spec.ts`, mock `gameManifests.spec.ts`, `a11y.<role>.spec.tsx`, `App.spec.tsx` |
| R-53 | `ManifestPage.spec.tsx` (pins, add and remove, on or off, retitle, reorder, the language library assets card), `model/manifestWords.spec.ts`, `model/pinVersions.spec.ts`, `model/deliveredAssets.spec.ts` (§31.2), `http/gameManifests.spec.ts`, mock `gameManifests.spec.ts`, `InventoryPage.spec.tsx` (a pinned version can't be deleted; the manifests that pin each version), `ItemLine.spec.tsx`, `inventory/model/pinnedBy.spec.ts`, `http/dto.spec.ts` (`pinnedBy`; Git Issue #148) |
| R-55 | `ManifestPage.spec.tsx` (the chip, promote and move back, refusals, the QA lock), `ManifestsPage.spec.tsx` (the list's chips), `model/manifestStates.spec.ts` (§31.2), `shared/lib/manifestLabels.spec.ts`, `http/gameManifests.spec.ts`, mock `gameManifests.spec.ts`, `languageApps.spec.ts` and `revisions.spec.ts`, `http/revisions.spec.ts`, `http/home.spec.ts`, `previewWords.spec.ts` |
| R-56 | `versions/DraftReview.spec.tsx`, `model/drafts.spec.ts`, the draft blocks of `ContentFormPage.spec.tsx`, `ContentsTable.spec.tsx` and `ContentVersionHistory.spec.tsx` (§25), `http/apps.spec.ts`, `http/dto.spec.ts`, mock `contentVersions.spec.ts` and `seedApps.spec.ts` |
| R-57 | `versions/LanguageVersionPanel.spec.tsx`, `model/languageVersion.spec.ts`, the language version blocks of `ContentFormPage.spec.tsx` and `model/drafts.spec.ts` (§25), `http/apps.spec.ts`, `http/dto.spec.ts`, mock `languageVersion.spec.ts` and `seedApps.spec.ts` |
| R-58 | `AssetMediaDrafts.spec.tsx`, `model/mediaDrafts.spec.ts` (§19), `http/library.spec.ts`, `http/libraryDto.spec.ts`, mock `library.spec.ts` |
| R-54 | `AuditLogPage.spec.tsx`, `model/auditParams.spec.ts`, `model/auditParams.zone.spec.ts`, `model/entryText.spec.ts` (§31.3), `http/auditLog.spec.ts`, mock `auditLog.spec.ts`, `contractFixtures.spec.ts` (`auditEntryListJson`), `a11y.spec.tsx` |
| R-64 | `GroupsPage.spec.tsx`, `GroupPage.spec.tsx`, `model/groupCode.spec.ts`, `model/groupWords.spec.ts` (§31.6), `ManifestPage.spec.tsx` and `model/listingGroups.spec.ts` (§31.2), `http/groups.spec.ts`, mock `groups.spec.ts`, `contractFixtures.spec.ts` (`groupJson`), `a11y.<role>.spec.tsx` |
| R-65 | `src/app/reviewAssignments.off.spec.tsx` (off until `REVIEWERS_ENABLED`), `AssignmentsPage.spec.tsx`, `AssignmentPage.spec.tsx`, `ItemList.spec.tsx`, `model/answers.spec.ts`, `model/assignmentParams.spec.ts`, `model/assignmentWords.spec.ts` (§31.7), `http/reviewAssignments.spec.ts`, mock `reviewAssignments.spec.ts`, `contractFixtures.spec.ts` (`reviewAssignmentWithItemsJson`, `reviewAssignmentItemJson`, `createdReviewAssignmentJson`), `a11y.<role>.spec.tsx` |
| R-66 | `VersionPage.spec.tsx`, `ItemLine.spec.tsx` (§22), `SnapshotPage.spec.tsx` (§19), `http/content.spec.ts`, mock `revisions.spec.ts`, `contractFixtures.spec.ts` (`contentItemProvenanceJson`), `a11y.<role>.spec.tsx`. That a Publish records only what the games use is the API's test |
| R-59 | `ReviewPage.spec.tsx` (§31.4), `src/app/reviewer.spec.tsx` (§9), `UsersPage.reviewers.spec.tsx` (§29), `permissions.spec.ts`, `http/review.spec.ts`, `http/users.spec.ts`, mock `review.spec.ts` and `curation.spec.ts`. That the API refuses a reviewer everything else is the API's test |
| R-60 | `AssetRecordings.spec.tsx`, `AssetAudio.spec.tsx`, `SoundsSection.spec.tsx` (§19, §20), `model/mediaDrafts.spec.ts`, `shared/ui/media-file.spec.tsx`, `LanguagesPage.spec.tsx` (a language with recordings is not deleted), `http/libraryDto.spec.ts`, `http/words.spec.ts` (the note), mock `library.spec.ts` |
| R-61 | `AssetReviews.spec.tsx`, `AssetRecordings.spec.tsx`, `AssetFilterBar.spec.tsx`, `LibraryPage.spec.tsx`, `model/libraryParams.spec.ts` (§19), `http/library.spec.ts`, `http/libraryDto.spec.ts`, mock `library.spec.ts` |
| R-62 | `ContentsTable.spec.tsx` (Launch for each role, a disabled Launch with its reason), `model/contentFlags.spec.ts` (both reasons) (§25), `launchUrl.spec.ts` (§13) |
| R-63 | `WorklistPage.spec.tsx`, `UploadRecordingDialog.spec.tsx`, `RecordField.spec.tsx`, `model/worklistParams.spec.ts`, `model/toCreate.spec.ts`, `model/recorder.spec.ts` (§31.5), `AddAssetDialog.spec.tsx` (its note and starting tags), `webImage.spec.ts` (the site may use the microphone), `LibraryPage.spec.tsx` (the link), `http/library.spec.ts`, mock `worklist.spec.ts`, `contractFixtures.spec.ts` (`recordingWorklistJson`), `a11y.<role>.spec.tsx` |
| R-51 | `HomePage.spec.tsx`, `model/homeWords.spec.ts` (§31.1), `http/home.spec.ts`, mock `home.spec.ts`, `a11y.<role>.spec.tsx`, `SideNav.spec.tsx`, `breadcrumbs.spec.ts`, `signInLanding.spec.tsx` |

## 33. Engineering checks with no R-id [auto]

Section 10 (architecture, styling, fonts, docs, start-up graph, dev server), section 11 (size and chunk graph),
section 12 (workflows, web image, CI scripts) check engineering rules from the constitution and specs 004, 006, 012,
014, 015 and 076. The PRD names the accessibility gate and the 80% coverage floor for the web repo (PRD §6); none
of these checks has a matching R-id.

## 34. Hand-run checks [manual]

| Check | Procedure | When |
|---|---|---|
| Production smoke | `npm run smoke:prod`: mock-mode build, `vite preview` on 4179, headless Edge or Chrome; `/sign-in` heading, "Sign in as admin", the Home heading and the "Sections" navigation, at least one prefetch hint, no uncaught page errors | Before handing over a build (`README.md`); not in `verify` or CI |
| Web image behaviour | `docs/deploy.md` steps: `caddy validate` and `caddy fmt --diff`, build and run read-only, wait for healthy, `node scripts/web-image/check-server.mjs --url http://127.0.0.1:5714` (25 checks from 12 `check(` calls, some in loops; grep finds 13 because it also matches the definition), then `curl` spot checks | When the image or Caddyfile changes |
| Feature walk-throughs | `specs/<###>/quickstart.md` (for example `specs/025-publish-history/quickstart.md`): `npm run dev` on the mock, sign in per role, follow the numbered steps | When a feature is built or reviewed |
| Manual and exploratory checklists | Section "Manual & Exploratory Checklist" in each `specs/<###>/test-plan.md` (screen reader, visual, cross-browser). Spec 025's were run on the mock on 2026-12-11 (`specs/076-web-test-gates/manual-checks.md`): keyboard only, focus, the amber banner's and problems' contrast in light and dark (at least 6.24:1) and the 360px layout pass; a screen reader, "Show more revisions" (the mock has under a page) and the deployed test API were not run | Per feature, by hand |
| The design system in a real browser | `npm run dev` on the mock: the three fonts load from the app's own origin (network panel, no other host), the light menu, the Appearance select switches at once, survives a reload with no flash, and "Match the system" follows the OS setting live; light and dark at 360px | When the theme or the shell changes (spec 112); not yet run |
| Mock failure controls | `cmsMock.failNext()`, `failNextNetwork()`, `setOffline()`, `expireSession()`, `setProvider('firebase')`, `nextGoogleSignIn()`, `reset()` in the browser console (`README.md`) | Manual QA of error states |
| Against the real API | `VITE_API_MODE=http`, `npm run dev` on 5712 with the API on 5713 (`README.md`) | By hand only; no automated test runs the web app against the API |

## 35. Gaps [not automated]

- **No end-to-end browser tests.** Jest runs in jsdom; the only real-browser check (`smoke:prod`) is optional and
  covers sign-in and Languages only.
- **No test against the real API.** UI specs use the mock; HTTP specs use hand-copied fixtures, checked against a
  snapshot of the contract's schemas (v0.4.0, section 13) but not against a running API. The snapshot is refreshed by
  hand when the contract changes.
- **No coverage threshold.** Removed: `verify` holds coverage at 80% (spec 076, section 6).
- **Requirements screens.** The editor's download and individual rule fields have no case of their own (R-26). The screens stay as standing screens reached from the activity library (decided by George Dzavashvili on 2026-12-15, Git Issue #75).
- **Removing superseded versions** (R-19): no web screen, by decision (#78, 2026-12-28), so no web test.
- **Visible focus** is checked on 9 pages (`focus.spec.tsx`), not on the language, app, content or requirements pages; axe covers 31 URLs, Requirement versions, Language assets and a language's check with no versions among them, and the requirements editor.
- **Color contrast in the rendered page**: axe's color rules cannot run in jsdom; only theme tokens are checked.
- **Fonts and the scheme's first paint** (spec 112): jsdom loads no font and paints nothing, so the faces' look and
  the absence of a flash on reload are checked by hand only (section 34).
- **Screen readers, real browsers, narrow screens on devices**: by hand only, per feature test plans.
- **Lint warnings** do not fail `verify`.

## 36. Change log

- 2026-12-07 — george dzavashvili — First draft, describing the code on `main` at `4614e2f`.
- 2026-12-09 — george dzavashvili — Sections 3 and 6: fast mode is described as the one exception to running `verify` before a commit, and small changes run the same gates.
- 2026-12-10 — Bernhard Cena — UI text (Git Issue #43): new section 31 for the `ui-text` feature (later sections one number on), the inventory counts, the HTTP and mock rows, the accessibility URL, R-47 to R-49 and R-14, and the pass count of the T002 gates at `3300107`.
- 2026-12-10 — Bernhard Cena — QA fixes for UI text (T009): the mock's `uiTexts.spec.ts` has 13 cases; the inventory counts.
- 2026-12-11 — George Dzavashvili — Users (Git Issue #47): section 29 has 10 cases (deactivate, re-add, never "Remove"), the mock's `curation.spec.ts` 23, the R-03 row, the inventory counts, and the verify run of the change under load.
- 2026-12-11 — George Dzavashvili — The old publishing model's specs are gone (spec 044, Git Issue #44): the inventory counts, the HTTP, mock, publish, inventory and manifests rows, the R-35 to R-37 coverage (now "not served") and the pass count follow.
- 2026-12-11 — George Dzavashvili — Test gates (spec 076, Git Issue #76): the 80% coverage floor in `verify`, the contract fixture check (v0.4.0), the `shared/` and `model/` rules, four more focus pages, the Upload page's spec, spec 025's hand-run checks and the web image count; the inventory counts and the pass count follow.
- 2026-12-11 — George Dzavashvili — Activity library (Git Issue #46): new section 22.1 for the `activity-library` feature, the inventory counts, the HTTP and mock rows, the accessibility URL, R-21 and the read-only rows of R-17 and R-26 to R-28, and the pass count of the end-of-branch gates at `2850016`.
- 2026-12-11 — George Dzavashvili — Merge of the activity library (Git Issue #46) with specs 044, 047 and 076: the inventory recounted by grep for the merged tree (237 files, 2165 blocks) and the pass count of the merge's gates.
- 2026-12-11 — George Dzavashvili — Engine link (Git Issue #53, web part): the new and grown spec files in sections 3, 13, 14, 25 and 32, and the pass count of the spec 053 gates at `35583dc`.
- 2026-12-11 — George Dzavashvili — Merge of the engine link (Git Issue #53) with specs 044, 046, 047 and 076: the inventory recounted by grep for the merged tree (239 files, 2191 blocks), the content, apps, mock apps and curation rows and R-21/R-22 from both sides, and the pass count of the merge's gates.
- 2026-12-11 — George Dzavashvili — Screen fixes (Git Issue #77): counts and rows for the new and changed specs (start-up failure, retry, unsaved-edit guard, language form page, wording, picker refresh, README checks).
- 2026-12-11 — George Dzavashvili — Merge of the screen fixes (Git Issue #77) with specs 044, 046, 047, 053 and 076: the inventory recounted by grep for the merged tree (240 files, 2219 blocks, 127 `it.each`), the layout, inventory, upload, apps, publish, tokens and users rows for the merged specs (no delivery banner rows), and the pass count of the merge's gates.
- 2026-12-14 — George Dzavashvili — CI (Git Issue #38): section 5 says `ci.yml` also runs on pull requests into `develop`, with the checks green before a merge into `main` or `develop` (GitHub does not enforce it today) and no image published and no deploy requested from a pull request or from `develop`.
- 2026-12-14 — George Dzavashvili — Workflow rules (Git Issue #38): section 6 gives fast mode's `verify` once at the end of the branch, the gate for a documents-only commit and the tests it runs, the reviews before `develop` and `main`, and the tests removed with removed code.
- 2026-12-14 — George Dzavashvili — Review fixes of the work merged on 11 December (Git Issues #44, #46, #47, #53, #76, #77): the inventory recounted by grep (242 files, 2255 blocks, 127 `it.each`; `workflows.spec.ts` 25, not 24), new rows for `boot.spec.tsx` and `RequirementsBuilderPage.spec.tsx` (with its axe and import cases), the grown and shrunk rows (with the guard, activity library, Users, load failure, content page, gates and architecture cases asked for in the review of PR #31), the contract fixture check's new rules, R-03 and R-35 to R-37 without the removed absence tests, the requirements gap, and the pass count of the final gates.
- 2026-12-14 — George Dzavashvili — Requirements screens (Git Issue #75): the inventory recounted by grep (244 files, 2284 blocks, 131 `it.each`), the new `RequirementVersionsPage.spec.tsx` and `RequirementsRedirect.spec.tsx` rows, the grown HTTP requirements, inventory, activity library, builder and a11y rows (22 URLs), section 26 no longer partial, R-26 and R-27, the requirements gap narrowed, and the pass count of this change's gates.
- 2026-12-15 — George Dzavashvili — Review of PR #34 (Git Issue #75): the inventory recounted by grep (244 files, 2299 blocks, 134 `it.each`), the check path's cases in the activity library, HTTP and mock requirements, redirect, Language assets and builder (dry run) rows, R-26 and R-27 (fully met for every role), section 26 marked partial again (download and rule fields untested), a11y at 23 URLs, and the pass count of the review changes' gates.
- 2026-12-15 — George Dzavashvili — Second review of PR #34 (Git Issue #75): the counting pattern widened to blocks with a type argument (`it.each<Role>(`) and the inventory recounted (244 files, 2314 blocks, 146 `it.each`), with the rows it changes (a11y, apps pages, contents table, publish model, requirement versions); the activity library row (focus after "Check <language>", the failed language list) and the Language assets row (pointer); the pass count of these gates.
- 2026-12-15 — George Dzavashvili — Section 35's requirements gap (Git Issue #75): no longer names where the screens live as an open question; they stay as standing screens (decided by George Dzavashvili on 2026-12-15). No test or count changes.
- 2026-12-16 — Bernhard Cena — Contract fixtures with every error code (Git Issue #110): section 13's check has 5 blocks and checks the error fixtures with their own codes, the snapshot coming from the API at `98c013e`, whose `Error` enum lists every code the API sends (the case that guarded the two codes set aside is removed with them); the inventory recounted by grep (244 files, 2313 blocks, 146 `it.each`; `src/test/` 10, section 15's `contractFixtures.spec.ts` 5).
- 2026-12-16 — Bernhard Cena — Contract fixtures with every error code (Git Issue #110): section 7 gives the branch's `CI=true npm run verify` on its final head (244 suites, 5461 tests, one fewer than `develop`: the removed guard case), with the previous run kept as history.
- 2026-12-16 — George Dzavashvili — The Curious Learning design system (Git Issue #112): the counts of the specs it changed and the new `ColorSchemeSelect.spec.tsx` (245 files, 2328 blocks), section 9 and 10 rows, a hand-run check for the fonts and the switch in a real browser, and the gap it leaves.
- 2026-12-16 — George Dzavashvili — Section 7 (Git Issue #112): the design system's full run, 245 suites and 5457 tests; #110's run moves to the history.
- 2026-12-16 — George Dzavashvili — The design system's review (Git Issue #112): the counts of the specs it changed and the new `inlineAsset.spec.ts` (246 files, 2336 blocks, 149 `it.each`), the section 9 to 11 and 23 rows, the size check's font rule, and section 7 with the full run (246 suites, 5541 tests); the first run moves to the history.
- 2026-12-16 — George Dzavashvili — The Home page (Git Issue #111): new section 31.1 for the `home` feature, the inventory recounted by grep (250 files, 2382 blocks), the HTTP and mock rows, the menu, breadcrumb and landing rows, the accessibility URL, R-51 (and R-50 as not served), and the pass count of the end-of-branch gates at `86f0926`.
- 2026-12-16 — George Dzavashvili — Review of PR #38 (Git Issue #111): the inventory recounted by grep (250 files, 2386 blocks, 160 `it.each`), the Home, home words, table, docs and breadcrumb rows for the review's cases, the smoke check's row (Home heading), and the pass count of the gates at `c7a3e40` (5660 tests).
- 2026-12-16 — George Dzavashvili — Users (Git Issue #117): section 29 has 31 blocks (status, Reactivate with its confirmation, the guard until the reload, stale rows, focus, jest-axe), `http/dto.spec.ts` 20, mock `curation.spec.ts` 13, 41 contract fixtures, the R-03 row, the inventory counts (250 files, 2403 blocks, 162 `it.each`) and the pass count of the branch's verify run at `505a62a`.
- 2026-12-17 — George Dzavashvili — Workflow rules (Git Issue #136): section 6 says the independent review happens on the branch before it is pushed and its pull request opened, runs fast mode's `verify` before the review and again before the push, and calls the pull request from `develop` into `main` a release opened only when a person asks for it, meant once each working day.
- 2026-12-17 — George Dzavashvili — Syllable and sentence references (Git Issue #114, F9): the counts of the specs it changed (2421 blocks in all, 1224 in features, 321 in the mock), 42 contract fixtures and the snapshot from the API's `develop` at `692e2af`, the R-12 row, and section 7 with the branch's verify run at `1c016f1` (250 suites, 5700 tests).
- 2026-12-18 — George Dzavashvili — Review of syllable and sentence references (Git Issue #114): the counts after the review's fixes (2425 blocks in all, 1227 in features, 322 in the mock, 163 `it.each`), the `usages.spec.ts` and section 25 rows, the R-28 row saying the API's tests cover referenced syllables and sentences in an asset set, and section 7 with the verify run at `ffdb859` (250 suites, 5705 tests).
- 2026-12-18 — George Dzavashvili — Section 3's table is written by `npm run specs:stamp` and checked by `npm run specs:check` in CI (Build layer relabelled, a new `.each` row), sections 2, 4, 5 and 6 say fast mode is the default with the touched folder's own specs and CI the one full run, and sections 11 and 12 add the three spec-documents spec files and `verify`'s new step (Git Issues #137 and #143).
- 2026-12-18 — George Dzavashvili — Section 6 adds that fast mode, for any change under `src/`, also runs the specs that read the whole source tree (`styling`, `architecture`, `fonts`, `startup` and `indexHtml` in `src/app/`), which a folder's own specs miss (review of #143).
- 2026-12-18 — George Dzavashvili — Section 3's block pattern reads type arguments nested one level deep and arrow types, so the 8 `it.each<…>(` blocks it missed are counted (review of #143).
- 2026-12-18 — George Dzavashvili — Section 11 gives the spec-documents spec files' counts after the review of #143 (30, 6 and 25 blocks) and what the new scenarios check.
- 2026-12-18 — George Dzavashvili — Manifests (Git Issue #123): new §31.2 for the `manifests` feature (44 blocks), `http/gameManifests.spec.ts` (9) and the mock's `gameManifests.spec.ts` (8), `InventoryPage.spec.tsx`'s pinned-version refusal, `a11y.spec.tsx` with Manifests and a manifest, `App.spec.tsx` without the old redirect's two cases, the contract snapshot from the API at `820e29a` with 44 fixtures, and R-52, R-53 and R-19 in §32.
- 2026-12-18 — George Dzavashvili — Section 2.2 says where a new test belongs: each rule is tested once, at the lowest layer that can prove it (Git Issue curiouslearning/cl-cms-express-api#133).
- 2026-12-19 — George Dzavashvili — Faster web CI (Git Issue #132): Jest runs one fewer worker than the CPUs on a GitHub runner, from two to four (three on a four-CPU runner) and two for the local gate run, and the accessibility suite is split into one file per role, `a11y.contributor`, `a11y.user` and `a11y.admin` specs with the role-independent checks left in `a11y.spec.tsx`, the same 134 tests.
- 2026-12-19 — George Dzavashvili — Faster web CI (Git Issue #132): the feature sections and the R-id table point at the per-role accessibility files for the sweep over the roles, and section 3 no longer mentions a `describe.each` over the roles.
- 2026-12-19 — George Dzavashvili — Faster web CI (Git Issue #132): the rule for new tests (Git Issue #133) says a new page is added to the `SECTIONS` list in `src/test/a11y.tsx`, which the three per-role accessibility files share, and `a11y.spec.tsx` only takes checks that are not a sweep over the roles.
- 2026-12-19 — George Dzavashvili — Manifests in two panels (Git Issue #116): §31.2 rewrites the rows of the two page specs, `ManifestsPage.spec.tsx` (10 blocks) and `ManifestPage.spec.tsx` (48 blocks), whose dialog checks now run jest-axe on the whole page.
- 2026-12-19 — George Dzavashvili — Manifests in two panels (Git Issue #116): §31.2 adds `model/manifestList.spec.ts` (2 blocks) and `model/deliveredAssets.spec.ts` (3 blocks), and `model/manifestWords.spec.ts` (7 blocks) no longer tests a games count.
- 2026-12-19 — George Dzavashvili — Manifests in two panels (Git Issue #116): `http/gameManifests.spec.ts` (14 blocks) and the mock's `gameManifests.spec.ts` (14 blocks) cover the five new routes.
- 2026-12-19 — George Dzavashvili — Manifests in two panels (Git Issue #116): R-52 and R-53 in §32 lose their "not automated" notes; in all, 43 tests are added and 3 removed.
- 2026-12-19 — George Dzavashvili — Manifests found in the browser (Git Issue #116): §31.2's `ManifestsPage.spec.tsx` (11 blocks, one panel below `lg`), `ManifestPage.spec.tsx` (50, the "Games table" region and the assets card's sentences) and `model/deliveredAssets.spec.ts` (4), section 15's `table` (5, a labelled scroll region), section 14's mock `requirements.spec.ts` (6, the asset set as the API answers it) and R-28's note; 7 tests are added and 2 removed.
- 2026-12-21 — George Dzavashvili — Manifest states (Git Issue #122, F13): the rows and counts of the specs it changed (36 blocks added, none removed: `manifestStates.spec.ts` new, `ManifestPage.spec.tsx` 62, `ManifestsPage.spec.tsx` 12, `http/gameManifests.spec.ts` 18, mock `gameManifests.spec.ts` 22, `languageApps.spec.ts` 14, `revisions.spec.ts` 26, `http/revisions.spec.ts` 18, `http/home.spec.ts` 6), the R-55 coverage row, and the contract fixtures checked against the snapshot from the API's pull request #156.
- 2026-12-21 — George Dzavashvili — The Apps tab as a view of the language manifest (Git Issue #124): the counts of http/languageApps.spec.ts (10), mock languageApps.spec.ts (15), appRows.spec.ts (10) and LanguageAppsTab.spec.tsx (55), and the R-30 coverage row; 9 blocks added, 3 removed (the mock's override-row cases).
- 2026-12-21 — George Dzavashvili — The decoders of the Apps tab's manifest and of the Manifests page accept a manifest without a state, and the Apps tab lists its apps with no state word and no QA lock (Git Issue #124).
- 2026-12-22 — Bernhard Cena — Sections 13, 14, 22, 22.1, 24 and 32 for the pins rule (Git Issue #148): 14 blocks added (`http/dto.spec.ts` 1, mock `gameManifests.spec.ts` 3 and `revisions.spec.ts` 2, `InventoryPage.spec.tsx` 4, `UploadCards.spec.tsx` 1, the new `inventory/components/ItemLine.spec.tsx` 1, `inventory/model/pinnedBy.spec.ts` 2), 7 removed (`InventoryPage.spec.tsx` 2, `model/newestVersions.spec.ts` 5), several rewritten (the upload message, the Activity library's versions, the mock's live versions), one contract fixture added (`pinnedContentItemJson`), and `http/dto.spec.ts`'s count corrected to the grep's 23.
- 2026-12-22 — Bernhard Cena — Section 7 gives the branch's full run on its final head: 266 suites, 6107 tests, all passing (Git Issue #148).
- 2026-12-22 — Bernhard Cena — Sections 9, 15, 18, 19, 22, 23, 24, 31 and 32 for the small fixes of the test of `develop` (Git Issue #150): 22 blocks added (`SideNav.spec.tsx` 2, shared UI `layout` 1, `table` 1, `dialog` 1 and `confirm` 1, `LanguagesPage.spec.tsx` 2, `appRows.spec.ts` 1, `AssetDetail.spec.tsx` 1, `ItemLine.spec.tsx` 2, the new `inventory/components/PreviewThumb.spec.tsx` 1, `buildTree.spec.ts` 2, `ReserveCards.spec.tsx` 2, `uploadRules.spec.ts` 3, `UiTextPage.spec.tsx` 2), none removed, the version and preview buttons' names updated where specs find them, and the counts of section 15's shared UI total and `PreviewDialog.spec.tsx` corrected to the grep's 126 and 17 before this branch's additions.
- 2026-12-22 — Bernhard Cena — Sections 18, 22 and 31 for the review's test fixes of the small fixes (Git Issue #150): 6 blocks added (`LanguageAppsTab.spec.tsx` 1, `LanguagesPage.spec.tsx` 1, `InventoryPage.spec.tsx` 2, `ui-text/model/uiText.spec.ts` 1, `UiTextPage.spec.tsx` 1), and `LanguageAppsTab.spec.tsx`'s count corrected to the grep's 57 (the section gave 55 where the file had 56 before this branch).
- 2026-12-22 — Bernhard Cena — Section 7 gives the branch's full run on its final head: 267 suites, 6151 tests, all passing (Git Issue #150).
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game (Git Issue #119): sections 13, 14, 24 and 25 count the new tests of the schema notice and the schema proposal (20 added, none removed: http uploads 2, http schemas 3, mock schemas 3, upload rules 5, upload cards 2, schema builder 5; one fixture added), and R-23's row names them.
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): sections 13, 14 and 25 count the tests of dismissing by upload and of a replaced proposal (4 added: `schemaErrors.spec.ts` 1, mock `schemas.spec.ts` 1, `SchemaBuilderPage.spec.tsx` 2).
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): section 25 counts the app page's proposal note tests (2 added to `AppDetailPage.spec.tsx`).
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): section 25 counts an axe check of the builder's proposal note and one of the app page's (2 added), and the focus after Dismiss.
- 2026-12-22 — George Dzavashvili — Schema from an uploaded game, review (Git Issue #119): section 25 counts the mock's rule that an unlinked or re-linked app has no proposal (1 added to mock `schemas.spec.ts`; the seeded link changed no count).
- 2026-12-22 — George Dzavashvili — Drafts (Git Issue #120, R-56): section 25 adds `versions/DraftReview` and `model/drafts` and the draft blocks of the content page, contents table and version history (40 files, 364 blocks: proposed documents, the focus after a review, wrapping, no "Create version from this" on a draft), sections 13 and 14 the client's and the mock's draft and proposed-document blocks with 48 contract fixtures from the API branch's snapshot at `e8482b59`, and a new R-56 coverage row.
- 2026-12-22 — George Dzavashvili — Second review of drafts (Git Issue #120): section 25 adds a proposed document's taken name and "Reload" on the draft banner, the newer draft after a 409 and a whole-page axe check on the content page (40 files, 367 blocks), and section 14 the mock's 409 for a proposal whose name a person took and an app's delete taking its proposed documents (five blocks added, none removed).
- 2026-12-22 — George Dzavashvili — Drafts in the sample data (Git Issue #120, found in the browser): section 25 adds Feed The Monster's seeded draft mark, proposed document and draft note (40 files, 369 blocks), and section 14 the seed's draft and proposed document on Feed The Monster (four blocks added, none removed).
- 2026-12-22 — George Dzavashvili — Tokens can't change app-facing content without a person, the web half of Git Issue #83 (`specs/083-tokens-and-publish-rest`): section 19 adds `AssetMediaDrafts.spec.tsx` and `model/mediaDrafts.spec.ts`; sections 13 and 14 name the media-draft blocks of the library client and mock specs; section 24's `UploadCards.spec.tsx` shows a contributor the slug cards only and drops the locked engine settings test, `uploadRules.spec.ts` always sends the settings, and the mock refuses a contributor's upload; the R-57 trace row is added and R-18's extended; the per-file counts of `http/library.spec.ts`, `http/libraryDto.spec.ts` and mock `library.spec.ts` follow the tests this change added; the library rows count the "Draft waiting" mark and filter tests; `AssetMediaDrafts.spec.tsx` counts the button-name tests.
- 2026-12-23 — George Dzavashvili — Create a language version (Git Issue #55, R-57): 21 blocks added and none removed, with three new spec files (`versions/LanguageVersionPanel` 6, `model/languageVersion` 4, mock `languageVersion` 5) and blocks in `http/dto` 1, `http/apps` 1, mock `seedApps` 1, `model/drafts` 1 and `ContentFormPage` 2; section 13's snapshot comes from the API branch `055-language-version-from-library` (52 fixtures), section 25 has 42 files and 382 blocks, and section 32 maps R-57.
- 2026-12-23 — George Dzavashvili — The review of Git Issue #55: 12 blocks added and none removed (`http/dto` 3, `model/languageVersion` 2, `model/drafts` 1, `versions/LanguageVersionPanel` 3, mock `languageVersion` 3), section 25 has 42 files and 388 blocks, and section 13's snapshot comes from the API branch at `b6d6e2dc`, with the review's result fields and a draft summary's source.
- 2026-12-23 — George Dzavashvili — The browser check of Git Issue #55: 6 blocks added and 5 removed (`model/languageVersion` 6, its per-place blocks replaced by the distinct-row and default-name ones; `versions/LanguageVersionPanel` 10), section 25 has 42 files and 389 blocks.
- 2026-12-23 — George Dzavashvili — The merge with #83's web half: #83 had cited R-57, which the API's PRD (on its develop) gives to Git Issue #55, so the web's references to the media drafts of Git Issue #83 cite R-58.
- 2026-12-28 — George Dzavashvili — Git Issue #173: the traceability table gains R-62.
- 2026-12-28 — George Dzavashvili — Git Issue #173: the R-19 row and the known gap say the missing screen for superseded versions is by decision (#78, 2026-12-28).
- 2026-12-28 — George Dzavashvili — Cleanup after the 23 Dec release (Git Issue #172): section 8's 56 checks that are not the per-role sweep are in three files that run side by side, `a11y.spec.tsx` (28), `a11y.library.spec.tsx` (17) and `a11y.forms.spec.tsx` (11), none added or removed; the contract snapshot comes from the API's branch of the same issue, with the audit log's change entries.
- 2026-12-28 — George Dzavashvili — The language version panel’s fixes (Git Issue #170, R-57): 9 blocks added and 1 removed (`versions/LanguageVersionPanel` 16, its "no Create draft" block for a needed choice replaced by the pickers’; `model/languageVersion` 7; mock `languageVersion` 9).
- 2026-12-28 — George Dzavashvili — The review of Git Issue #170: `ContentFormPage` 47, a draft created after the editor left the page.
- 2026-12-28 — George Dzavashvili — The review of Git Issue #170: `model/languageVersion` 8, repeated names numbered.
- 2026-12-28 — George Dzavashvili — The review of Git Issue #170: `versions/LanguageVersionPanel` 17, the choices kept after a refused create.
- 2026-12-28 — George Dzavashvili — The review of Git Issue #170: `versions/LanguageVersionPanel` 18, the selects disabled during a second check.
- 2026-12-28 — George Dzavashvili — Section 25’s total is recounted: 42 files, 417 blocks, as its rows add up to; it read 389 where the files had 406 before Git Issue #170, which adds 11.
- 2026-12-28 — George Dzavashvili — Audit log page (Git Issue #171): new section 31.3 for the `audit-log` feature (Back and Forward included), the HTTP and mock rows, the accessibility (57 beside the per-role sweep, 29 in `a11y.spec.tsx`) and focus rows, the test environment for another time zone and R-54's coverage row.
- 2026-12-28 — George Dzavashvili — Reviewer roles (Git Issue #61): new section 31.4 (`review`), `reviewer.spec.tsx` in section 9, the client, mock, permission and Users specs in sections 13, 14, 16 and 29, and the coverage row of R-59.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the reviews (Git Issue #61): sections 13, 14, 16, 29 and 31.4 count and describe the new cases for the setting, the confirmation, clean-up, published games only and the review list.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the second security review (Git Issue #61): sections 13, 14 and 29 count and describe the new cases for the live revision's games and for a role that is out of date.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the browser check (Git Issue #61): section 29 counts and describes the new case for the width of the Role column.
- 2026-12-28 — George Dzavashvili — Reviewer roles, after the third review (Git Issue #61): sections 13, 14 and 29 count and describe the new cases for languages that are out of date.
- 2026-12-29 — George Dzavashvili — Audio as a managed asset, the web half of Git Issue #39 (`specs/039-audio-managed-asset`): section 19 adds `AssetRecordings.spec.tsx`, the shared `media-file.spec.tsx` and `LanguagesPage.spec.tsx` (the refusal for a language with recordings) gain cases, sections 13, 14, 19 and 20 count the new cases of the client, the mock and the panels, and section 32 adds R-60.
- 2026-12-29 — George Dzavashvili — Four fixes from the 29 Dec release review (Git Issue #181): section 29 counts eight more blocks in `UsersPage.reviewers.spec.tsx` (its deleted-language case now deletes a real language) and section 31.3 one more in `AuditLogPage.spec.tsx`, sections 14 and 18 say what the changed cases check, and section 7 has the branch's full run.
- 2026-12-30 — George Dzavashvili — Audit log, a person's access (Git Issue #178): section 13 counts two more blocks in the HTTP `auditLog.spec.ts` and section 14 one more in the mock's, section 31.3 three more in `AuditLogPage.spec.tsx` and two in `entryText.spec.ts`, section 13 names the contract snapshot's new source, and section 7 has the branch's full run.
- 2026-12-30 — George Dzavashvili — Review status of library items and recordings, the web part (Git Issue #40, `specs/040-asset-review-status`): section 19 adds `AssetReviews.spec.tsx`, sections 13, 14 and 19 count the new cases of the client, the mock, the page and the recordings, and section 32 adds R-61.
- 2026-12-30 — George Dzavashvili — Rolling back to the live revision after a later attempt (Git Issue #182): sections 14 and 27 count the 26 cases added (mock `revisions.spec.ts` 3, `PublishHistory.spec.tsx` 15, `rollbackOutcome.spec.ts` 8); none removed.
- 2026-12-30 — George Dzavashvili — Section 7 has the gates' results for rolling back to the live revision after a later attempt (Git Issue #182).
- 2026-12-30 — George Dzavashvili — Recording worklist, the web half of Git Issue #41 (`specs/041-recording-worklist`): new section 31.5, the mock's `worklist.spec.ts`, the page in the per-role accessibility sweep, the link in `LibraryPage.spec.tsx`, the contract fixture and R-63's coverage; 43 test blocks added, none removed.
- 2026-12-30 — George Dzavashvili — The recording worklist's full gates (Git Issue #41): new entry in section 7.
- 2026-12-30 — George Dzavashvili — Recording worklist after the reviews (Git Issue #41): sections 9, 14 and 31.5 count and describe the added blocks.
- 2026-12-30 — George Dzavashvili — Recording worklist after the second review (Git Issue #41): section 14 counts and names the mock's added block.
- 2026-12-30 — George Dzavashvili — A change of a user says which role the page showed (Git Issue #183): section 13 counts one block fewer in `http/users.spec.ts`, whose case of an empty change can no longer be written.
- 2026-12-30 — George Dzavashvili — Section 7 has the full run of the branch `183-expected-role` (Git Issue #183).
- 2026-12-30 — George Dzavashvili — Groups (Git Issue #65, slice 1): new section 31.6 for the `groups` feature, the HTTP and mock rows, the refused manifest delete, three more addresses in the accessibility sweep and the trace of R-64.
- 2026-12-30 — George Dzavashvili — The three tests of a manifest's purpose, state and author in words move from the manifests feature to `shared/lib/manifestLabels.spec.ts` (Git Issue #65).
- 2026-12-30 — George Dzavashvili — Section 7 has the gates' results for the Groups page, slice 1 (Git Issue #65).
- 2026-12-30 — George Dzavashvili — The tests added after the review of the Groups page: sections 14 and 31.6 (Git Issue #65).
- 2026-12-30 — George Dzavashvili — Recording in the browser (Git Issue #41, slice 2, `specs/175-worklist-recording`): section 31.5 adds `RecordField.spec.tsx` and `model/recorder.spec.ts` and the dialog's recording, section 15 the shared `audio-file-field.spec.tsx`, section 2.1 the fake microphone; 26 test blocks added, none removed, those of the review's findings included.
- 2026-12-30 — George Dzavashvili — The full gates of recording in the browser (Git Issue #41, slice 2): new entry in section 7.
- 2026-12-30 — George Dzavashvili — What is still to be created on the recording worklist (Git Issue #41, slice 3, `specs/191-worklist-placeholders`): section 31.5 with `model/toCreate.spec.ts`, the mock's `worklist.spec.ts`, `AddAssetDialog.spec.tsx` and R-63's coverage; no test is removed.
- 2026-12-30 — George Dzavashvili — Review assignments (Git Issue #62, slice 1): new section 31.7 for the `review-assignments` feature, the HTTP and mock rows, the R-65 coverage row, and two more addresses for the per-role accessibility checks (31).
- 2026-12-30 — George Dzavashvili — After the review of Git Issue #62: section 31.7's rows and the new `ItemList.spec.tsx`, the HTTP and mock rows, `form-dialog` and `titled-panel` in section 15, and a manifest's dialog that stays open while it saves (31.2).
- 2026-12-30 — George Dzavashvili — The review flow off (Git Issue #62, `specs/196-review-assignments-gate`): the new `src/app/reviewAssignments.off.spec.tsx` (section 9), one more block each in `breadcrumbs.spec.ts`, `permissions.spec.ts`, `sessionInfo.spec.ts`, `http/dto.spec.ts` and the mock's `reviewAssignments.spec.ts`, and the R-65 row.
- 2026-12-30 — George Dzavashvili — `DocumentForm.spec.tsx` may take 60 s for each test, after one passed 15 s on a loaded machine (Git Issue #199).
- 2026-12-30 — George Dzavashvili — Sections 8, 13, 14, 19 and 22 and the traceability table for R-66: 13 blocks added, with the new `VersionPage.spec.tsx` and `SnapshotPage.spec.tsx`; none removed (Git Issue #58).
- 2026-12-30 — George Dzavashvili — Sections 13, 15 and 22: 5 blocks added, none removed, for the paged library items, the shared `pager-button.spec.tsx` and the mock's refusal to delete a language with snapshots (Git Issue #58, after the review).
- 2026-12-30 — George Dzavashvili — The blocks for the closing rules of the upload and edit dialogs, the audit panel's person and the mock's `people`, and the requirement range reads R-01 to R-65 (Git Issue #200).
- 2026-12-30 — George Dzavashvili — Section 31.7 (Git Issue #62, `specs/197-review-assignments-slice2`): 21 blocks added and none removed in `AssignmentPage.spec.tsx`, `AssignmentsPage.spec.tsx`, `assignmentWords.spec.ts`, the client's and the mock's `reviewAssignments.spec.ts` and the new `pager-button.spec.tsx`; sections 13 and 15 follow.
- 2026-12-30 — George Dzavashvili — Merge of `develop` (Git Issues #200 and #62, slice 2) into build provenance (Git Issue #58): the blocks recounted on the merged tree.
- 2026-12-31 — George Dzavashvili — The draft preview's tests (Git Issue #57): 6 blocks added (`DraftPreviewDialog.spec.tsx` 3, `LanguageAppsTab.spec.tsx` 1, `http/content.spec.ts` 1, mock `createMockApi.spec.ts` 1), none removed.
- 2026-12-31 — George Dzavashvili — One "Games" number on Languages (Git Issue #45, part 1): no test block is added or removed; the blocks of `LanguagesPage.spec.tsx`, `languageRules.spec.ts`, mock `db.spec.ts` and `createMockApi.spec.ts`, `http/languages.spec.ts` and `dto.spec.ts` check `games`, and the contract snapshot and fixtures are the API's without the old model.
- 2026-12-31 — George Dzavashvili — One block added to `http/dto.spec.ts` (three cases): a language's number of games against an API that sends no `games` (Git Issue #45).
