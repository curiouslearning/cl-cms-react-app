# Implementation Plan: GitHub Actions CI/CD, Releases and Controlled Deploys

**Branch**: `011-github-actions` | **Date**: 2026-10-21 | **Spec**: [spec.md](./spec.md)

## Summary

Replace CircleCI with GitHub Actions: PR checks; `develop` → `development` (skipped until enabled); release-please on
`main` for versions, tags, GitHub Releases and the curated CHANGELOG's release section; one SPA bundle per release,
attached to the release and promoted unchanged to `test` (on release) and `production` (by hand), each behind a GitHub
environment, with smoke tests and Hosting rollback. Shell stays in `scripts/ci/` (tested by `test-ci.sh`); the YAML only
wires jobs, permissions and environments. CircleCI stays until the first green GitHub deploy.

## Technical Context

**Language/Version**: Bash (scripts), GitHub Actions YAML; Node 22.23.3 for the build.
**Primary Dependencies**: none added to `package.json`. Actions pinned by SHA (research R10). Tools downloaded in CI by
checksum: shellcheck 0.11.0, actionlint 1.7.12, zizmor 1.30.1. firebase-tools 15.32.1 (unchanged, via `npx`).
**Testing**: `scripts/ci/test-ci.sh` (stubs for `gh`, `gcloud`, `curl`), actionlint (+ shellcheck on `run:` blocks),
zizmor, `npm run verify` at every commit. The workflows themselves can only be proven by real runs (test-plan).
**Target Platform**: GitHub-hosted `ubuntu-24.04`; Firebase Hosting site per environment.
**Constraints**: keyless (OIDC → WIF); no new runtime dependency; start-up budget untouched (no `src/` change).

## Constitution Check

| Principle | Status |
|---|---|
| I Strict types | No TypeScript change |
| II Feature architecture | No `src/` change |
| III Colocated specs | No app behaviour changes, so no Jest spec; CI behaviour is tested by `scripts/ci/test-ci.sh`, as in spec 006 |
| IV Green build | `npm run verify` at every commit; CI enforces all five gates as the required check `verify` |
| V–VII UI, a11y, performance | Not touched |
| VIII Spec-driven | This spec, one commit per task |
| IX Dependencies | No npm dependency added. CI tools are pinned and checksum-verified (research R10) |
| Delivery: CHANGELOG | Kept and still curated (research R2, decision D1); an `[Unreleased]` entry for this feature |

## Workflows and jobs

| File | Trigger | Jobs (permissions) |
|---|---|---|
| `.github/workflows/ci.yml` | `pull_request` → `develop`, `main`; `workflow_call` | `verify`, `ci-scripts`, `workflows` (all `contents: read`) |
| `.github/workflows/develop.yml` | `push` → `develop` | `ci` (calls ci.yml); `deploy-development` (`contents: read`, `id-token: write`; env `development`; `if: vars.DEVELOPMENT_DEPLOY_ENABLED == 'true'`) |
| `.github/workflows/release.yml` | `push` → `main` | `ci`; `release-please` (`contents/pull-requests/issues: write`); `changelog` (release PR: `contents: write`); `build` (`contents: read`); `publish` (`contents: write`, uploads assets); `start-test-deploy` (`actions: write`); `sync-develop` (`contents: read`, `pull-requests: write`) |
| `.github/workflows/deploy.yml` | `workflow_dispatch` (environment: test/production, version) on a tag | `check` (`contents: read`, `deployments: read`); `deploy` (`contents: read`, `id-token: write`; env = input; concurrency `deploy-<env>`) |
| `.github/dependabot.yml` | weekly | `github-actions`, target `develop` |
| `release-please-config.json`, `.release-please-manifest.json` | | node, `skip-changelog`, manifest `0.0.0` |

Top-level `permissions: {}` everywhere.

## Scripts (`scripts/ci/`)

| Script | Change |
|---|---|
| `lib.sh` | `mode_for development`; `setting_assigned` + `check_settings` accepts an empty `VITE_API_BASE_URL` (F5); `credentials_source` (CircleCI token or a credentials file); `hosting_*` helpers |
| `deploy.sh` | Uses `GOOGLE_APPLICATION_CREDENTIALS` from `google-github-actions/auth` when there is no CircleCI token; CircleCI-only variables required only on CircleCI; run label from `DEPLOY_RUN_LABEL` |
| `hosting-release.sh` (new) | `before` / `after` / `rollback <workspace>` (research R8) |
| `release-bundle.sh` (new) | `build <version> <out-dir>`: one bundle when test and prod settings match, else one each (research R7); reproducible tar.gz, `BUNDLES`, `SHA256SUMS`. `unpack <dir> <env>`: checksum, then `dist/`; says whether prod's bundle is test's |
| `check-release.sh` (new) | `<test\|production> <version>`: ref = tag = version, SemVer, tag commit on `origin/main`; production: newest `test` deployment is `success` (research R9) |
| `changelog.sh` (new) | `release <version> [date]` (move `[Unreleased]`), `check` (US3-3) |
| `smoke.sh` | `/api/me` through Hosting when `firebase.json` has a `run` rewrite (FR-009) |
| `test-ci.sh` | Cases for every change above, with stub commands |

Every new script: `#!/usr/bin/env bash`, `set -euo pipefail`, sources `lib.sh`, no `set -x`, passes `bash -n` and
`shellcheck -x`.

## Environment matrix

| Environment | Trigger | Gate | Artifact | Deploy | After |
|---|---|---|---|---|---|
| development | push to `develop` | CI green + `DEVELOPMENT_DEPLOY_ENABLED` | bundle built in the job (`.env.cms-development`) | `deploy.sh development` | smoke, rollback on failure |
| test | release created (release PR merged) → `Deploy release` dispatched on the tag | `check` + `test` reviewer, tags `v*` | the release asset `BUNDLES` names for test (SHA-256 checked) | `deploy.sh test` | smoke, rollback on failure; deployment status = the "tested" marker |
| production | manual `Deploy release` on the tag, version typed again | `check` (incl. test success) + `production` reviewers, no self-review, tags `v*` | the asset `BUNDLES` names for prod: test's file once D2(a) is done, else prod's own, built at release time | `deploy.sh prod` (on-main check) | smoke, rollback on failure |

## Complexity Tracking

| Item | Why | Simpler alternative rejected |
|---|---|---|
| Dispatching `Deploy release` from the release workflow | Makes the deploy's ref the tag, so environments and WIF can require `v*` tags with `GITHUB_TOKEN` alone | Deploying inside the release run: ref would be `main`, the tag rule impossible |
| Two records of a release (curated CHANGELOG, generated notes) | Constitution requires the curated file | Generated CHANGELOG needs an amendment (D1) |
| Hosting REST calls in shell | No CLI command restores a specific version non-interactively with a check | `hosting:clone` works but cannot verify the live version first |
