# Test Plan: Environment pipeline (the app's part)

**Feature**: `specs/014-env-pipeline/` | **Branch**: `chore/env-pipeline` | **Date**: 2026-10-23
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (offline); the first real run is still to come (section 7)

## 1. Scope

### In scope

- US1: `publish-image` in `ci.yml` and `scripts/ci/publish-image.sh`.
- US2: `request-test-deploy` in `ci.yml` and `scripts/ci/request-test-deploy.sh`.
- US3: `dev.yml`, the dev placeholder, and that no other job logs in to Google.
- US4: Firebase Hosting and CircleCI retired.

### Out of scope

- The pin pull request's checks and merge, the VM deploy, rollback and `mark-tested`: cl-cms-infra-tofu
  `specs/004-env-pipeline`.
- GitHub's and Google's side (WIF claims, the registry, the pin-PR token): only a real run proves them
  (cl-cms-infra-tofu `docs/ENV-PIPELINE.md` section 9).

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| Workflow structure (in `npm run verify`) | Jest over the parsed YAML | `src/app/workflows.spec.ts` (reader: `src/test/workflowYaml.ts`) |
| CI scripts against fakes (in `ci-scripts`) | Bash with fake `docker` and `gcloud` on `PATH` | `scripts/ci/test-ci.sh` |
| Web image contract (in `npm run verify`) | Jest over the config text | `src/app/webImage.spec.ts` |
| Workflow syntax and security (in `workflows`) | actionlint 1.7.12 (with shellcheck on `run:` blocks), zizmor | `.github/workflows/` |

**Environments**: every gate ran in a `node:22` container (`--cpus 2 --memory 4g`) on Docker in WSL Ubuntu 24.04;
actionlint in `rhysd/actionlint:1.7.12`.

## 3. Traceability Matrix

`workflows.spec.ts` names below are the `it(...)` texts; `test-ci.sh` names are its case names.

| Story | Acceptance criterion | Covered by | Status |
| ----- | -------------------- | ---------- | ------ |
| US1-1 | On a push to `main`, after `verify`, `ci-scripts`, `workflows`, `image`: Environment `test`, only `contents: read` + `id-token: write`, log in as the publisher then publish | `workflows.spec.ts` → "needs every required check: verify, ci-scripts, workflows and image (US1-1)", "runs only on a push to main, never on a pull request (US1-1, US1-2)", "runs in the Environment test (US1-1)", "has only contents: read and id-token: write (US1-1)", "logs in with google-github-actions/auth, then runs scripts/ci/publish-image.sh (US1-1)", "logs in as the publisher service account, the registry writer only (US1-1, T011)"; "runs the required checks on every event, with contents: read only" | ✅ |
| US1-2 | No publish or pin request on a pull request | `workflows.spec.ts` → "runs only on a push to main, never on a pull request (US1-1, US1-2)", "runs only on a push to main (US1-2, US2-1)", "runs on pull requests into main and pushes to main, and grants nothing at the workflow level" | ✅ |
| US1-3 | Builds in `cms-test`, pushes `web:<sha>`, writes the digest reference to `image-ref` | `test-ci.sh` → "publish-image: builds and pushes web:<sha>, records it by digest", "publish-image: builds in cms-test mode, pushes the commit tag, writes image-ref" | ✅ |
| US1-4 | A re-run reuses the published digest and builds nothing | `test-ci.sh` → "publish-image: a re-run reuses the published digest", "publish-image: a re-run builds nothing" | ✅ |
| US1-5 | Fails on a lookup error other than not found, an unreadable digest, or no `AR_REPO` | `test-ci.sh` → "publish-image: a lookup error other than not found stops it", "publish-image: refuses a digest it cannot read", "publish-image: needs AR_REPO" | ✅ |
| US2-1 | Needs `publish-image`; `contents: read` only; runs in Environment `test` (to read `INFRA_REPO_TOKEN` as an Environment secret); `pin-test`, never cancelled; runs the script with the published `image-ref`, the full history and `GITHUB_TOKEN` | `workflows.spec.ts` → "needs publish-image only (US2-1)", "runs only on a push to main (US1-2, US2-1)", "has contents: read only and runs in the test Environment (US2-1)", "runs one at a time in the concurrency group pin-test, never cancelled (US2-1)", "runs scripts/ci/request-test-deploy.sh with publish-image's image-ref (US2-1)", "gives propose-pin.sh the full history and the run's read-only GITHUB_TOKEN (US2-1, T011)" | ✅ |
| US2-2 | Fails before GitHub without `INFRA_REPO`/token, with a malformed `INFRA_REPO`, or without `image-ref` | `test-ci.sh` → "request-test-deploy: needs INFRA_REPO and its token", "request-test-deploy: INFRA_REPO is owner/name", "request-test-deploy: needs publish-image first" | ✅ |
| US3-1 | `dev.yml`: `workflow_dispatch` only, no permissions, no action, every step `::error::` and `exit 1` | `workflows.spec.ts` → "runs only by hand (US3-1)", "grants no permissions, at the workflow or any job (US3-1)", "only runs steps that print an error and exit 1, and uses no action (US3-1)" | ✅ |
| US3-2 | Only `publish-image` uses `google-github-actions/auth` or `id-token: write` | `workflows.spec.ts` → "only publish-image in ci.yml uses google-github-actions/auth", "only publish-image in ci.yml asks for id-token: write, and no workflow does at the top level"; "has exactly ci.yml and dev.yml" | ✅ |
| US4-1 | No `.circleci/`, `firebase.json`, `.firebaserc`, `deploy.yml`, `release.yml`, `develop.yml` | `workflows.spec.ts` → "%s is gone (US4-1)" ×6 | ✅ |
| US4-2 | No Firebase action or CLI in any step | `workflows.spec.ts` → "no step uses a Firebase action or runs the Firebase CLI (US4-2)" | ✅ |
| US4-3 | The Caddyfile owns the security headers; the image builds with `ci.yml`'s `NODE_VERSION` | `webImage.spec.ts` → "sends exactly the four security headers, and drops the Server header (FR-004)", "sends them on error answers too (handle_errors starts with fresh headers)", "builds with the Node version CI uses, within the engines range" | ✅ |
| FR-006 | The workflows' structure is checked in the gates | `workflows.spec.ts` (all of the above); its YAML reader → "reads mappings, sequences, item mappings, block scalars, flow lists, {} and scalars, without comments", "throws on %s" ×11 | ✅ |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Required checks fail on `main`: no publish | `needs` asserted ("needs every required check …") | ✅ |
| Two merges close together: pin requests queue, never cancel | "runs one at a time in the concurrency group pin-test, never cancelled (US2-1)" | ✅ |
| The pin job can't use the publisher's identity | "has contents: read only and runs in the test Environment (US2-1)", "only publish-image in ci.yml asks for id-token: write …" | ✅ |
| A new workflow file appears unreviewed by these checks | "has exactly ci.yml and dev.yml" | ✅ |
| A YAML construct the reader doesn't know is misread | the reader throws instead ("throws on %s": anchors, aliases, tags, `>`, flow maps, documents, tabs, duplicate keys, odd indentation, stray text, unterminated strings) | ✅ |

## 5. Manual & Exploratory Checklist

No UI change, so the accessibility and layout checks don't apply. To do on the first real run (ENV-PIPELINE.md
section 7, step 9):

- [ ] A pull request into `main` runs `verify`, `ci-scripts`, `workflows`, `image`; `publish-image` and
      `request-test-deploy` show as skipped.
- [ ] The merge runs `publish-image` in Environment `test`, and the log shows `Published …/web@sha256:…`.
- [ ] Re-running `publish-image` for that commit says nothing is rebuilt and reports the same digest.
- [ ] `request-test-deploy` opens (or updates) the pin pull request on cl-cms-infra-tofu for that digest.
- [ ] Running `Deploy dev (placeholder)` by hand fails at once with the ENV-PIPELINE.md section 8 error.

## 6. Results

### Gates (at T012, after merging T011; the same at T007-T010)

| Gate | Result | Notes |
| ---- | ------ | ----- |
| `npm run verify`: lint | ✅ | oxlint, 0 warnings |
| `npm run verify`: typecheck | ✅ | `tsc -b` |
| `npm run verify`: test | ✅ 2614/2614 tests, 139/139 suites | `workflows.spec.ts`: 39 tests (37 before T012) |
| `npm run verify`: build and size | ✅ | initial JS 135.97 kB gzip (budget 150 kB) |
| `bash scripts/ci/test-ci.sh` | ✅ 51 cases, 0 failed | |
| `bash scripts/ci/build.sh test` | ✅ | `VITE_API_MODE=http VITE_API_BASE_URL=` (same origin) |
| actionlint 1.7.12 | ✅ | no findings |

One full `verify` run at T007 timed out in `src/app/a11y.spec.tsx` (180 s while other agents' containers were busy);
that spec passed alone (81/81) and the whole gate passed on the re-run. No code was changed for it.

### Coverage

No product code changed. `src/test/` is excluded from coverage (`jest.config.js`); the YAML reader is exercised by
`workflows.spec.ts`'s reader cases and by parsing both workflows.

## 7. Known Gaps & Risks

- zizmor wasn't run locally (no container pulled); the `workflows` job runs it on GitHub.
- What only a real run proves (WIF against GitHub's token claims, the registry's answers, the pin-PR token's calls):
  cl-cms-infra-tofu `docs/ENV-PIPELINE.md` section 9, and section 5 above.
- `request-test-deploy.sh`'s success path (clone cl-cms-infra-tofu, `propose-pin.sh web`) has no local test here;
  `propose-pin.sh` is tested in cl-cms-infra-tofu (`scripts/tests/ci/run.sh`).
- `workflows.spec.ts` checks structure, not behaviour: GitHub's evaluation of `if:`, `needs` and Environments is
  assumed.

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | cms-app-dev (Claude) | 2026-10-23 | Ready for QA |
| Reviewer | | | |
