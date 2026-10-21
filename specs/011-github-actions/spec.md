# Feature Specification: GitHub Actions CI/CD, Releases and Controlled Deploys

**Feature Branch**: `011-github-actions` (from `010-firebase-auth` @ `7eb1d86`)

**Created**: 2026-10-21

**Status**: Draft (implemented on this branch; awaiting QA and the first real runs)

**Input**: Orchestrator: "Move CMS CI/CD from CircleCI to GitHub Actions. The workflows build and deploy cl-cms-app
(SPA → Firebase Hosting) to the services the OpenTofu repos provision, with auto versioning, changelog generation and
standard deployment controls." Twin feature: cl-cms-express-api `014-github-actions`. Background:
`ai-workspaces/cms.md` §3, `ai-workspaces/cms-test-deploy-runbook.md` §6–§8 and §F (same-origin Hosting rewrite),
this repo's `docs/deploy.md`, `.circleci/config.yml` and `scripts/ci/*.sh` (spec 006).

## Clarifications

### Session 2026-10-21 (answered by the devops agent; each is an assumption for the user to confirm)

- Q: Branch model? → A: `develop` is the integration branch (feature PRs merge into it); `main` is the release branch
  (only `develop` → `main` PRs and the release PR merge into it). Creating `develop` and making it the default branch
  is a user step. Merges use **merge commits**, never squash: the constitution's per-task commits must reach `main`, and
  release-please reads them.
- Q: What runs on a pull request? → A: `verify` (`npm run verify`: lint, typecheck, test, build, size),
  `ci-scripts` (bash -n, shellcheck, the CI script self-tests, the release build check, the changelog check) and
  `workflows` (actionlint, zizmor). All three are required status checks on `develop` and `main`.
- Q: What does a push to `develop` do? → A: CI, then a deploy to `development` when the repository variable
  `DEVELOPMENT_DEPLOY_ENABLED` is `true`. Otherwise the deploy job is **skipped** (shown as skipped, no deployment
  record, no failure). A repository variable, not an environment one: GitHub resolves environment variables only after a
  job has started, so they cannot skip a job (research R4).
- Q: How are versions and release notes made? → A: release-please on `main`, from Conventional Commits. It keeps a
  release PR up to date; merging it bumps `package.json`, creates the tag `vX.Y.Z` and a GitHub Release with generated
  notes. The hand-curated `CHANGELOG.md` stays (constitution, Delivery Artifacts); the release PR gets `[Unreleased]`
  renamed to `[x.y.z] - date` automatically (research R2, decision D1 for the user).
- Q: What is the release artifact? → A: Built **once per release**, in the release run, from the tag, and attached
  to the GitHub Release with `SHA256SUMS` and a `BUNDLES` manifest (which bundle each environment gets, and the
  settings it was built with). When `.env.cms-test` and `.env.cms-prod` set the same `VITE_API_MODE` and
  `VITE_API_BASE_URL` (the same-origin layout, runbook §7 decision A), **one** bundle is built and both environments
  get it: production deploys the very file test smoke-tested. When they differ, two bundles are built (test settings,
  prod settings), both at release time; production then deploys its own bundle, still never rebuilt at promotion time,
  and the promotion log says the bundle is not the one test ran. At `a3b1f0f` test is same-origin but `.env.cms-prod`
  still bakes `https://cms-api-next.curiouslearning.net`, so releases get two bundles until decision D2 is taken
  (recommended: prod moves to the same rewrite and an empty base, which `firebase.json` already assumes, because the
  file is shared by both sites).
- Q: When does `test` deploy? → A: When a release is created (the release PR merge). The release workflow starts the
  `Deploy release` workflow **on the tag**, so the run's ref is `refs/tags/vX.Y.Z` and the `test` environment can be
  restricted to `v*` tags. It waits for the `test` environment's reviewer, deploys, smoke-tests, and rolls Hosting back
  to the previous release if the smoke test fails.
- Q: When does `production` deploy? → A: Only by hand: run `Deploy release` with "Use workflow from" = the tag, environment
  `production` and the same version typed as confirmation. It refuses a version that is not a `vX.Y.Z` tag on `main`, or
  whose newest `test` deployment is not successful. It deploys the same release asset (no rebuild), gated by the
  `production` environment (required reviewers, prevent self-review, `v*` tags only), then smoke + rollback.
- Q: Concurrency? → A: One deploy per environment at a time; an in-progress deploy is never cancelled. GitHub keeps at
  most one waiting run per group, so a newer waiting deploy replaces an older waiting one (research R6).
- Q: Credentials? → A: Keyless only: GitHub's OIDC token → GCP Workload Identity Federation → a per-environment deployer
  service account. The infra changes are written as a contract (`contracts/infra-contract.md`), not made here.
- Q: CircleCI? → A: Kept unchanged until the first green GitHub deploy, then retired by a later task.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Every pull request is checked (Priority: P1)

A developer opens a PR into `develop` (or `develop` → `main`); GitHub Actions runs the project's gates and the CI
self-checks and reports them as required checks.

**Independent Test**: open a PR with a failing spec; `verify` fails and the PR cannot merge.

**Acceptance Scenarios**:

1. **Given** a PR into `develop` or `main`, **When** CI runs, **Then** `verify` runs `npm ci` and `npm run verify`
   (lint, typecheck, test, build, size) on the pinned Node version.
2. **Given** the same PR, **When** CI runs, **Then** `ci-scripts` runs `bash -n` and `shellcheck -x` on every
   `scripts/ci/*.sh`, `scripts/ci/test-ci.sh`, both deploy builds (`build.sh test`, `build.sh prod`) and the changelog
   check.
3. **Given** the same PR, **When** CI runs, **Then** `workflows` runs actionlint and zizmor on `.github/`, both
   downloaded at a pinned version and refused unless their SHA-256 matches.
4. **Given** any workflow, **Then** its top-level `permissions` is `{}`, each job asks only for what it uses, every
   third-party action is pinned to a full commit SHA with a version comment, and checkouts that need no git push keep no
   credentials.

### User Story 2 - Integration deploys to development, or skips cleanly (Priority: P2)

**Independent Test**: push to `develop` with `DEVELOPMENT_DEPLOY_ENABLED` unset; CI passes and `deploy-development`
shows as skipped.

**Acceptance Scenarios**:

1. **Given** a push to `develop`, **When** the workflow runs, **Then** CI runs, and `deploy-development` runs only if
   CI passed and `DEVELOPMENT_DEPLOY_ENABLED` is `true`.
2. **Given** the flag is on, **When** the job runs, **Then** it builds with `.env.cms-development`, logs in keylessly
   with the `development` environment's settings, deploys, smoke-tests and rolls back on a failed smoke test.
3. **Given** the flag is on but a setting is missing, **Then** the job fails naming the missing variable or file.

### User Story 3 - Releases are versioned and noted automatically (Priority: P1)

**Independent Test**: merge `develop` → `main`; a release PR appears (or is updated) with the next version.

**Acceptance Scenarios**:

1. **Given** Conventional Commits on `main`, **When** the release workflow runs, **Then** release-please opens or
   updates the release PR with the next SemVer version in `package.json` and `package-lock.json`.
2. **Given** the release PR, **When** the release workflow has updated it, **Then** its `CHANGELOG.md` has the
   `[Unreleased]` entries under `## [x.y.z] - YYYY-MM-DD` with an empty `## [Unreleased]` above.
3. **Given** any PR, **When** `ci-scripts` runs, **Then** it fails if `package.json`'s version (other than `0.0.0`) has no
   `## [x.y.z] - date` section in `CHANGELOG.md` or `## [Unreleased]` is missing.
4. **Given** the release PR is merged, **When** the release workflow runs, **Then** the tag `vX.Y.Z` and a GitHub Release
   with generated notes exist, and the release has the SPA bundle(s) `cl-cms-app-vX.Y.Z*.tar.gz`, `BUNDLES` and
   `SHA256SUMS` attached.
5. **Given** a release was created, **Then** the workflow starts `Deploy release` on the tag for `test`, and opens (or
   reuses) a PR that merges `main` back into `develop`.

### User Story 4 - Test deploys a release behind a reviewer, with rollback (Priority: P1)

**Independent Test**: approve the `test` deployment of a release; the site serves its entry script; a forced smoke
failure restores the previous Hosting version.

**Acceptance Scenarios**:

1. **Given** `Deploy release` for `test`, **When** it starts, **Then** `check` refuses a run whose ref is not the tag
   named by the version input, a version that is not `vX.Y.Z`, or a tag whose commit is not on `main`.
2. **Given** the check passed, **When** a `test` reviewer approves, **Then** `deploy` downloads the release's bundle,
   verifies its SHA-256, checks it against `.env.cms-test`, records the live Hosting version, deploys and smoke-tests.
3. **Given** the smoke test fails, **Then** the job restores the previously live Hosting version, checks it is live,
   and fails. If there was no previous version, it says so and fails.
4. **Given** the deploy, **Then** the run shows a GitHub deployment to `test` with the site URL.

### User Story 5 - Production promotes the tested release (Priority: P1)

**Acceptance Scenarios**:

1. **Given** `Deploy release` for `production`, **When** `check` runs, **Then** it also refuses a version whose newest
   `test` deployment is not `success`.
2. **Given** the check passed and a `production` reviewer (not the person who started it) approves, **Then** the
   release asset `BUNDLES` names for prod is deployed (no rebuild), checked against `.env.cms-prod` (http only),
   smoke-tested and rolled back on failure; the log says whether it is the same file test ran.
3. **Given** two production runs, **Then** they never overlap and an in-progress one is never cancelled.

### User Story 6 - The setup is documented (Priority: P2)

**Acceptance Scenarios**:

1. `docs/deploy.md` describes the GitHub Actions pipeline, the environment variables, the GitHub settings the user
   must make and how to release, promote and roll back.
2. `contracts/infra-contract.md` lists the WIF provider, its attribute mapping and condition, the service accounts and
   roles each environment needs.

### Edge Cases

- The release PR is updated by the default `GITHUB_TOKEN`: GitHub runs no workflow for that push, so the required checks
  never report. With the GitHub App token (`RELEASE_APP_CLIENT_ID` + `RELEASE_APP_PRIVATE_KEY`) they do; without it a
  maintainer closes and reopens the release PR to run them (research R3).
- A release whose test deploy was rejected or failed can be deployed to test again by running `Deploy release` by hand.
- `.env.cms-test` and `.env.cms-prod` differ in `VITE_API_MODE`/`VITE_API_BASE_URL`: the release gets two bundles;
  every deploy still checks its bundle against the target's committed settings, so a bundle can never reach the wrong
  environment.
- Hosting has no previous version (first deploy): a failed smoke test cannot roll back; the job says so and fails.

## Requirements *(mandatory)*

- **FR-001**: PR checks `verify`, `ci-scripts`, `workflows` (US1), reusable by the other workflows (`workflow_call`).
- **FR-002**: Least privilege: top-level `permissions: {}`; job permissions as listed in `plan.md`; no long-lived
  credential anywhere; `persist-credentials: false` except where a job must fetch from the private repository.
- **FR-003**: Third-party actions pinned to full commit SHAs with a version comment; Dependabot (`github-actions`) keeps
  them current, against `develop`.
- **FR-004**: Release bundles are built once per version in the release run (one shared bundle when test and prod
  settings match, else one per environment), attached to the GitHub Release with `SHA256SUMS` and `BUNDLES`; every
  deploy verifies the checksum and the baked-in settings before deploying. Promotion never builds.
- **FR-005**: Deploys run in GitHub environments `development`, `test`, `production`, so each creates a deployment
  record with the site URL. Concurrency group per environment, `cancel-in-progress: false`.
- **FR-006**: A failed smoke test restores the previously live Hosting version (Hosting REST API, `releases.create` with
  `versionName`) only when the live version is still the one this job deployed.
- **FR-007**: `scripts/ci/lib.sh` accepts a present-but-empty `VITE_API_BASE_URL` (same origin, runbook F5) and still
  refuses a missing key; `development` is a known environment.
- **FR-008**: `scripts/ci/deploy.sh` works with the credentials file written by `google-github-actions/auth` as well as
  with CircleCI's OIDC token (CircleCI keeps working until retired).
- **FR-009**: When `firebase.json` has a Cloud Run rewrite, the smoke test also checks `/api/me` answers JSON through
  Hosting (not `index.html`).
- **FR-010**: Secrets never reach logs: no `set -x`; tokens only in files under a private temporary directory or in
  header files; workflow inputs reach shell only through environment variables.

## Success Criteria *(mandatory)*

- **SC-001**: actionlint and zizmor report nothing on `.github/`; `bash -n`, `shellcheck -x` and `test-ci.sh` pass;
  `npm run verify` passes at every commit.
- **SC-002**: (first real runs, after D2) a release reaches `test` and `production` with the same bundle SHA-256 and
  no rebuild.
- **SC-003**: (first real runs) a forced smoke failure in `test` leaves the previous Hosting version live.

## Out of scope

- Editing the infra repos (contract only), creating GitHub settings, retiring CircleCI (later task), the `firebase.json`
  rewrite and the settings files' values (cms-app-dev, runbook F4).

## Decisions for the user (implemented behind the recommendation)

- **D1 Changelog** (research R2): keep the curated Keep-a-Changelog file; release-please writes generated notes to the
  GitHub Release only, and the release workflow moves `[Unreleased]` into the version's section in the release PR.
  No constitution amendment. Alternative: a generated CHANGELOG (needs an amendment of Delivery Artifacts).
- **D2 Prod settings** (research R7): move `.env.cms-prod` to `http` + empty `VITE_API_BASE_URL` (one bundle promoted
  unchanged; recommended), or keep a prod API host (two bundles per release, prod's not run in test).
- **D3 First version**: the manifest starts at `0.0.0`, so the first release is `0.1.0`. A `Release-As: 1.0.0` commit
  footer makes the go-live release `1.0.0`. Set `bootstrap-sha` in `release-please-config.json` to the merge commit of
  this feature into `main` if the first release notes should not list the whole history.
- **D4 Release token**: a GitHub App (recommended), a fine-grained PAT, or `GITHUB_TOKEN` with a manual close/reopen of
  each release PR (research R3).
- **D6 Deployers**: split the single `cl-cms-deployer` into a web and an API deployer per environment (recommended), or
  keep one bound to both repositories (contract §3).
