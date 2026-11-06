# Feature Specification: Environment pipeline (the app's part)

**Feature Branch**: `chore/env-pipeline` (from `012-web-image` at `fa89a42`, plus `011-github-actions`)

**Created**: 2026-10-23

**Status**: Implemented (offline checks pass; awaiting QA and the first real run)

**Input**: Orchestrator: move the CMS to the dev → test → prod model of cl-cms-infra-tofu `docs/ENV-PIPELINE.md`.
GitHub Actions only; only test is ever built for or deployed; dev and prod are fail-closed placeholders. Twin of
cl-cms-express-api `specs/018-env-pipeline`.

**Cross-repo design**: cl-cms-infra-tofu `docs/ENV-PIPELINE.md` is the source of truth for the model (section 1),
the per-repo workflows (section 2.2), artifact identity (section 3), the CI identity (section 6), the user's set-up
steps (section 7), turning dev or prod on (section 8) and the open decisions (section 10). This spec covers only what
this repository does; it does not restate that document.

## Scope

In this repository:

- `.github/workflows/ci.yml`: the required checks (`verify`, `ci-scripts`, `workflows`, `image`) on pull requests into
  `main` and pushes to `main`; on a push to `main`, `publish-image` → `request-test-deploy`.
- `.github/workflows/dev.yml`: the dev placeholder.
- `scripts/ci/publish-image.sh`, `scripts/ci/request-test-deploy.sh` and their cases in `scripts/ci/test-ci.sh`.
- Retiring Firebase Hosting and CircleCI from this repository.

Not here: the pin pull request's merge, the VM deploy, rollback and `mark-tested` (cl-cms-infra-tofu
`specs/004-env-pipeline`); the API's twin (cl-cms-express-api `specs/018-env-pipeline`); the prod web bundle going
same-origin (ENV-PIPELINE.md decision 6, a later change).

## User Scenarios & Testing

### User Story 1 - Publish the web image once per main commit (Priority: P1)

A merged pull request produces exactly one web image for its commit, pushed with a keyless login, so test (and later
prod) runs the bytes CI built.

**Independent test**: the workflow structure spec and the `publish-image` cases of `scripts/ci/test-ci.sh` (fake
`docker` and `gcloud`).

**Acceptance Scenarios**:

1. **Given** a push to `main`, **When** `verify`, `ci-scripts`, `workflows` and `image` have passed, **Then**
   `publish-image` runs in the GitHub Environment `test` with only `contents: read` and `id-token: write`, logs in with
   `google-github-actions/auth` (Workload Identity Federation) as the publisher service account
   (`GCP_PUBLISHER_SERVICE_ACCOUNT`, a registry writer only) and then runs `scripts/ci/publish-image.sh`.
2. **Given** a pull request, **When** CI runs, **Then** neither `publish-image` nor `request-test-deploy` runs.
3. **Given** a commit whose image is not in the registry, **When** `publish-image.sh` runs, **Then** it builds the web
   image in the `cms-test` mode, pushes `$AR_REPO/web:<sha>` and writes the pushed image's reference by digest
   (`…/web@sha256:…`) to `image-ref`.
4. **Given** a re-run for a commit whose image is already published, **When** `publish-image.sh` runs, **Then** it
   reuses that digest and builds nothing.
5. **Given** a registry lookup error other than "not found", a digest it cannot read, or no `AR_REPO`, **When**
   `publish-image.sh` runs, **Then** it fails.

### User Story 2 - Request a test pin (Priority: P1)

The published image is proposed to cl-cms-infra-tofu as test's new `web` pin; merging that pull request deploys it.

**Independent test**: the workflow structure spec and the `request-test-deploy` cases of `scripts/ci/test-ci.sh`.

**Acceptance Scenarios**:

1. **Given** `publish-image` succeeded on a push to `main`, **When** `request-test-deploy` runs, **Then** it needs
   `publish-image`, has only `contents: read`, runs in the GitHub Environment `test` (so it can read `INFRA_REPO_TOKEN` as an
   Environment secret), runs one at a time in the concurrency
   group `pin-test` without cancelling, and runs `scripts/ci/request-test-deploy.sh` with the published `image-ref`,
   the full history (`fetch-depth: 0`) and the run's `GITHUB_TOKEN`, so `propose-pin.sh` can refuse a commit that is
   not `main`'s tip or is older than the current pin.
2. **Given** no `INFRA_REPO` or `INFRA_REPO_TOKEN`, an `INFRA_REPO` that is not `owner/name`, or no `image-ref`,
   **When** `request-test-deploy.sh` runs, **Then** it fails before touching GitHub.

### User Story 3 - The dev placeholder fails closed (Priority: P1)

Dev does not exist yet (ENV-PIPELINE.md section 8). A run of its workflow must do nothing and say so.

**Acceptance Scenarios**:

1. **Given** `dev.yml`, **Then** it runs only by hand (`workflow_dispatch`), grants no permissions (`permissions: {}`,
   no job-level grants), uses no action, and every step prints an `::error::` and exits 1.
2. **Given** every workflow, **Then** only `ci.yml`'s `publish-image` uses `google-github-actions/auth` or asks for
   `id-token: write`.

### User Story 4 - Firebase Hosting and CircleCI are retired (Priority: P2)

**Acceptance Scenarios**:

1. **Given** the repository, **Then** there is no `.circleci/`, `firebase.json` or `.firebaserc`, and no
   `deploy.yml`, `release.yml` or `develop.yml` workflow.
2. **Given** every workflow, **Then** no step uses a Firebase action or runs the Firebase CLI.
3. **Given** the web image, **Then** its `Caddyfile` owns the security headers `firebase.json` used to define, and its
   build stage uses the Node version `ci.yml` sets (`NODE_VERSION`).

### Edge Cases

- A push to `main` whose required checks fail: `publish-image` does not run (`needs`).
- Two merges close together: the pin requests run one after the other, never cancelled (`pin-test`).
- `request-test-deploy` must not inherit the publisher's identity: it has no `id-token`. It runs in Environment `test` only so it can read
  `INFRA_REPO_TOKEN` as an Environment secret.

## Requirements

- **FR-001**: The web image MUST be built once per `main` commit, in the `cms-test` mode, and identified by digest.
- **FR-002**: Only `publish-image` MAY obtain a Google identity; it MUST run only on a push to `main`, in the
  Environment `test`, after the required checks.
- **FR-003**: `request-test-deploy` MUST only propose a pin (a pull request on cl-cms-infra-tofu); nothing in this
  repository deploys.
- **FR-004**: `dev.yml` MUST fail closed: no permissions, no login, no build, exit 1 with a pointer to
  ENV-PIPELINE.md section 8.
- **FR-005**: No Firebase Hosting or CircleCI configuration or step MAY remain.
- **FR-006**: The workflows' structure MUST be checked in `npm run verify` (actionlint and zizmor check syntax and
  security in the `workflows` job).

## Success Criteria

- **SC-001**: Every acceptance scenario above has an automated check in `npm run verify` or `scripts/ci/test-ci.sh`,
  except the parts only a real run can prove (test-plan.md section 7).
- **SC-002**: The first merge to `main` after set-up opens a pin pull request on cl-cms-infra-tofu for `web@sha256:…`
  (ENV-PIPELINE.md section 7, step 9).
