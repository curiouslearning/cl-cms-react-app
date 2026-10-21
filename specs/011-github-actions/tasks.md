---
description: "Task list for GitHub Actions CI/CD, releases and controlled deploys"
---

# Tasks: GitHub Actions CI/CD, Releases and Controlled Deploys

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [contracts/](./contracts/)

**Tests**: no app behaviour changes, so no Jest specs (plan, Constitution III). CI script behaviour is tested by
`scripts/ci/test-ci.sh` (stub `gh`, `gcloud`, `curl`, `npm`), which `ci-scripts` runs. Workflows are checked by actionlint
and zizmor. `npm run verify` passes at every commit. Real runs are listed in `test-plan.md`.

## Format: `[ID] [Story] Description`

## Phase 1: Scripts

- [X] T001 [US2][US4] F5 + development: `scripts/ci/lib.sh` `setting_assigned`; `check_settings` accepts a present
  but empty `VITE_API_BASE_URL` (same origin) and still refuses a missing key or an empty `VITE_API_MODE`;
  `mode_for development` (`.env.cms-development`). `test-ci.sh`: empty-base cases (test and prod), missing key,
  `development` mode; the committed `.env.cms-test` (T020) passes again
- [X] T002 [US4][US5] `deploy.sh` on GitHub Actions: `lib.sh credentials_source` (CircleCI token, else a readable
  `GOOGLE_APPLICATION_CREDENTIALS` file, else fail naming both); CircleCI-only variables required only on CircleCI; run
  label from `DEPLOY_RUN_LABEL`. `test-ci.sh` cases for `credentials_source`
- [X] T003 [US4][US5] `scripts/ci/hosting-release.sh before|after|rollback <workspace>` (Hosting REST, token in a
  header file); rollback only when the live version is still the one recorded by `after`, then verified. `test-ci.sh`
  cases with stub `gcloud`/`curl`
- [X] T004 [US3] `scripts/ci/release-bundle.sh build <version> <out>` / `unpack <dir> <env>` (one or two bundles,
  reproducible tar.gz, `BUNDLES`, `SHA256SUMS`; research R7). `test-ci.sh` cases with a stub `npm`: same settings → one
  file for both, different → two, tampered file refused
- [X] T005 [US4][US5] `scripts/ci/check-release.sh <test|production> <version>`: ref/tag/version match, SemVer, tag
  commit on `origin/main`; production: newest `test` deployment `success`. `test-ci.sh` cases with a stub `gh` and a
  throwaway git repository
- [ ] T006 [US3] `scripts/ci/changelog.sh release <version> [date]` and `check`. `test-ci.sh` cases (move, idempotent,
  missing section refused, `0.0.0` passes)
- [ ] T007 [US4] `smoke.sh`: when `firebase.json` has a `run` rewrite, `/api/me` through Hosting answers 200 JSON (never
  `index.html`). `test-ci.sh` case with a stub `curl`

## Phase 2: Workflows

- [ ] T008 [US1] `.github/workflows/ci.yml` (`verify`, `ci-scripts`, `workflows`) and `.github/dependabot.yml`
- [ ] T009 [US3] `.github/workflows/release.yml`, `release-please-config.json`, `.release-please-manifest.json`
- [ ] T010 [US4][US5] `.github/workflows/deploy.yml` (`check`, `deploy` with environment, concurrency, rollback)
- [ ] T011 [US2] `.github/workflows/develop.yml` (`ci`, `deploy-development` behind `DEVELOPMENT_DEPLOY_ENABLED`)

## Phase 3: Docs and delivery

- [ ] T012 [US6] `docs/deploy.md`: GitHub Actions pipeline, variables, settings, release/promote/rollback; CircleCI
  marked as kept until the first green GitHub deploy
- [ ] T013 Generate `specs/011-github-actions/test-plan.md`
- [ ] T014 Update `CHANGELOG.md` (`[Unreleased]`)

## Later (not in this feature)

- Retire CircleCI after the first green GitHub deploy: `.circleci/`, the CircleCI branch of `deploy.sh`/`lib.sh`, the
  CircleCI WIF provider (infra) and contexts.
