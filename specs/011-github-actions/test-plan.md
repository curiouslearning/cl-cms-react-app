# Test Plan: GitHub Actions CI/CD, Releases and Controlled Deploys

**Feature**: `specs/011-github-actions/` | **Branch**: `011-github-actions` | **Date**: 2026-10-21
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for QA (offline checks); live checks pending the first GitHub Actions runs

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- `.github/workflows/{ci,develop,release,deploy}.yml`, `.github/dependabot.yml`, `release-please-config.json`,
  `.release-please-manifest.json`.
- `scripts/ci/`: `lib.sh` (F5, `development`, `credentials_source`), `deploy.sh` (GitHub credentials), `smoke.sh`
  (`/api` through the rewrite), and the new `hosting-release.sh`, `release-bundle.sh`, `check-release.sh`,
  `changelog.sh`, `install-ci-tools.sh`.
- `docs/deploy.md` §0, `contracts/infra-contract.md`, `contracts/github-settings.md`.

### Out of scope

- App behaviour: no `src/` file changed by this feature (the T020/T021 merges are 010-firebase-auth's, with their own
  tests). The Jest suite runs unchanged.
- Anything needing GitHub, Google Cloud or Firebase accounts: nothing was pushed, configured or deployed (§5).

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| Workflow lint (expressions, contexts, permissions, `run:` scripts through shellcheck) | actionlint 1.7.12 | `.github/workflows/` |
| Workflow security | zizmor 1.30.1, `--offline`, `--min-severity=low` (and the `auditor` persona, for information) | `.github/` |
| Shell syntax and lint | `bash -n`, shellcheck 0.11.0 `-x` | `scripts/ci/*.sh` |
| Script behaviour | `scripts/ci/test-ci.sh` with stub `gcloud`, `curl`, `gh`, `npm`, a throwaway git clone and a scratch repo copy | `scripts/ci/test-ci.sh` (116 cases) |
| Real builds | `build.sh test`/`prod`, `release-bundle.sh build` + `unpack` + `check_bundle` on the real repo | local |
| Config | release-please keys checked against the release-please 17.6.0 JSON schema | `release-please-config.json` |
| Project gates | `npm run verify` | repo |

## 3. Traceability Matrix

| Story | Acceptance criterion | Covered by |
| ----- | -------------------- | ---------- |
| US1 | 1 `verify` runs npm ci + verify | `ci.yml` job `verify`; actionlint |
| US1 | 2 `ci-scripts` (bash -n, shellcheck, test-ci, both builds, changelog check) | `ci.yml` job `ci-scripts`; each command run locally |
| US1 | 3 `workflows` (actionlint, zizmor, pinned + SHA-256) | `ci.yml` job `workflows`; `install-ci-tools.sh` (checksums verified locally against the downloaded assets) |
| US1 | 4 permissions `{}`, SHA pins, no persisted credentials unless needed | zizmor (`excessive-permissions`, `unpinned-uses`, `artipacked`: no findings; two documented ignores) |
| US2 | 1 develop: CI, deploy only if `DEVELOPMENT_DEPLOY_ENABLED` | `develop.yml` `if: vars.…`; actionlint. Skip behaviour: **real run** |
| US2 | 2 build with `.env.cms-development`, deploy, smoke, rollback | `develop.yml`; `mode_for development` (test-ci `mode_for development`, `development same origin`) |
| US2 | 3 missing setting named | `build.sh` "not found"; `require_vars` (test-ci `credentials: none`) |
| US3 | 1 release PR with the next version | `release.yml` + config. **Real run** |
| US3 | 2 `[Unreleased]` moved on the release PR | test-ci `changelog: release moves…`, `…the entries now sit under the version`, `…release again changes nothing`; push: **real run** |
| US3 | 3 changelog check | test-ci `changelog: check refuses…`, `…passes with the section`, `0.0.0`, order, missing `[Unreleased]`, committed file |
| US3 | 4 tag, release, bundle(s) + BUNDLES + SHA256SUMS | test-ci `bundle: *` (9 cases); real `release-bundle.sh build v0.1.0` (two bundles at this commit); upload: **real run** |
| US3 | 5 dispatch on the tag; main → develop PR | `release.yml` `start-test-deploy`, `sync-develop`. **Real run** |
| US4 | 1 check: tag ref, SemVer, on main | test-ci `release: *` (13 cases) |
| US4 | 2 download, verify, check against settings, record, deploy, smoke | `deploy.yml`; test-ci `bundle: a changed asset…`, `an edited BUNDLES…`; deploy.sh dry run with a stub firebase-tools (commit T002) |
| US4 | 3 rollback on smoke failure, only over this deploy | test-ci `hosting: *` (12 cases) |
| US4 | 4 deployment record with URL | `environment.url`; **real run** |
| US5 | 1 production requires test success | test-ci `release: production …` (4 cases) |
| US5 | 2 same asset, no rebuild, prod checks, says if not test's file | test-ci `bundle: prod gets the file test ran`, `prod says its bundle differs`; `deploy.sh prod` keeps `require_on_main` and `check_bundle prod` |
| US5 | 3 one at a time, never cancelled | `concurrency` (actionlint); **real run** |
| US6 | 1, 2 docs and contracts | `docs/deploy.md` §0; `contracts/` |
| FR-007 | empty base accepted, missing refused | test-ci `test/prod same origin`, `empty URL with export and spaces`, `URL only in a comment`, `…longer name only`, `empty mode`, committed `.env.cms-test` |
| FR-008 | GitHub credentials in deploy.sh | test-ci `credentials: *` (4 cases); dry run |
| FR-009 | `/api/me` and `/api/previews/x/` through the rewrite | test-ci `smoke: *` (6 cases) |
| FR-010 | no secrets in logs | `hosting-release.sh` header file (test-ci checks the token never reaches a curl command line); inputs via `env:` (zizmor `template-injection`: none) |

## 4. Edge Cases & Negative Tests

Each is a test-ci case: a tampered or re-labelled release asset; a version that isn't `vX.Y.Z` (also a prerelease);
a run on a branch or on another tag; a tag off `main`; production while test is `failure` or `waiting`; a rollback over
another deploy, with no earlier release, without a `before` record, refused by the API; a foreign Hosting version name;
no access token; a CHANGELOG with `[Unreleased]` after the version or missing; `/api/me` served by the SPA fallback or
502; a trailing slash redirected (301) or served `index.html`.

## 5. Manual & Exploratory Checklist (first real runs)

- [ ] PR into `develop`: `verify`, `ci-scripts`, `workflows` report and are required.
- [ ] Push to `develop` with `DEVELOPMENT_DEPLOY_ENABLED` unset: `deploy-development` skipped, no deployment record.
- [ ] Merge `develop` → `main`: release PR opens; the release workflow adds the CHANGELOG commit; with the App token,
      CI runs on the release PR.
- [ ] Merge the release PR: tag, GitHub Release with notes, bundle(s) + `BUNDLES` + `SHA256SUMS`, Deploy release for
      test waiting for approval, main → develop PR.
- [ ] Approve test: WIF login works only in the `test` environment on a `v*` tag; deploy, smoke (incl. `/api/me`,
      `/api/previews/x/`) pass; deployment URL shown.
- [ ] Force a smoke failure in test (e.g. `APP_URL` pointing at a page without the entry): the previous Hosting
      release is live again.
- [ ] Promote to production: `check` refuses before test succeeded; a self-approval is refused; the deploy logs whether
      the bundle is test's.
- [ ] A Dependabot PR for an action passes `workflows`.

## 6. Results

### Latest `npm run verify`

At `f8ef549` (T012; T013/T014 change only Markdown): lint, typecheck, test (138 suites, 2536 tests), build and size
(135.97 kB of 150 kB initial JS) pass. `npm run verify` also passed at T001 and T002, and with T004's real release build.

### Coverage (`npm run test:coverage`)

Statements 95.76% (4952/5171), branches 88.9% (2965/3335), functions 97.27% (1747/1796), lines 97.49% (4200/4308).
Unchanged by this feature (no `src/` change).

### CI checks

`bash -n` and `shellcheck -x scripts/ci/*.sh`: clean. `scripts/ci/test-ci.sh`: 116 cases, 0 failed. actionlint: no
findings. zizmor (`--min-severity=low`): no findings; two ignores with reasons (`self-repository`: actionlint doesn't
accept `$/`; `artipacked` on the two checkouts that push or fetch from the private repo).

## 7. Known Gaps & Risks

- Nothing here ran on GitHub or touched GCP; §5 lists what only real runs prove.
- Until decision D2 (prod same origin), production deploys a bundle test never ran.
- Release PR updated with `GITHUB_TOKEN` gets no CI (D4). The CHANGELOG commit on release-please's branch is re-added
  on each regeneration; if release-please refuses to update a branch it didn't write, the job's push must be dropped
  for a manual edit (watch the first release).
- The App's private key is used outside a GitHub environment (zizmor auditor: `secrets-outside-env`). Optional
  hardening: a `release` environment holding it.
- Infra (WIF provider, web deployer, `run.viewer`, the API service in every Firebase project) is a contract only.

## 8. Sign-off

| Role | Name | Date | Result |
| ---- | ---- | ---- | ------ |
| Implementer | devops agent | 2026-10-21 | Offline checks pass |
| QA | | | |
| Reviewer | | | |
