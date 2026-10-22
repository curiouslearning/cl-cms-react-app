# Research: GitHub Actions CI/CD (011)

Prior art is the CircleCI pipeline of spec 006: `.circleci/config.yml` and `scripts/ci/*.sh`, and the API's twin
(cl-cms-express-api `.circleci/config.yml`, `scripts/ci/*.sh`, spec 007). Citations are `path:line` at `7eb1d86`.

## R1. What is carried over, and what is not

| CircleCI behaviour | Where | GitHub Actions |
|---|---|---|
| Gates = `npm ci` + `npm run verify` | `.circleci/config.yml:63-84` | `ci.yml` job `verify` |
| shellcheck 0.11.0 pinned by SHA-256, `bash -n`, `shellcheck -x` on `scripts/ci/*.sh` | `.circleci/config.yml:67-78` | `ci.yml` job `ci-scripts`, same version and checksum |
| CI script self-tests | `.circleci/config.yml:79-81` | `ci-scripts` runs `scripts/ci/test-ci.sh` (extended) |
| Both deploy builds checked on every change | `.circleci/config.yml:85-89` | `ci-scripts` runs `build.sh test` and `build.sh prod`, as before |
| Committed per-environment settings, shell `VITE_*` dropped, `.local` override refused | `scripts/ci/build.sh:19-30` | unchanged, reused |
| Prod refuses a non-`http` build, before and after building | `scripts/ci/lib.sh:78-80,118-120` | unchanged; the release build is the prod build |
| Keyless login (OIDC → WIF → deployer SA), external-account credential file for firebase-tools | `scripts/ci/deploy.sh:52-76` | `google-github-actions/auth` writes the same kind of file; `deploy.sh` uses it (R5) |
| `firebase target:apply` + `firebase deploy --only hosting:app` with a message | `scripts/ci/deploy.sh:50,78-83` | unchanged |
| Token-scrubbed `firebase-debug.log` kept only on failure | `scripts/ci/lib.sh:151-192`, `.circleci/config.yml:57-60` | unchanged; uploaded with `actions/upload-artifact` on failure |
| Prod only from a commit on `main` | `scripts/ci/lib.sh:130-141` | unchanged in `deploy.sh`, plus `check-release.sh` before any deploy |
| Smoke test (entry script, deep link, cache headers, 404 for missing assets, custom domain then `web.app`) | `scripts/ci/smoke.sh` | unchanged, plus `/api/me` through the rewrite when there is one (FR-009) |
| One deploy per site at a time (`serial-group`) | `.circleci/config.yml:111-112,127-128` | `concurrency` per environment, `cancel-in-progress: false` (R6) |
| Approval-gated prod on `vX.Y.Z` tags (`hold-prod`) | `.circleci/config.yml:118-135` | GitHub environment `production` with required reviewers on a `Deploy release` run started on the tag |
| Restricted context as the real prod gate | cms.md §3 "Pipelines" | Environment protection + WIF condition on the `environment` claim (contract) |

**Deliberately not carried over**

- `main` → test on every merge (`.circleci/config.yml:110-117`). Test now takes releases only; `develop` → development
  takes every merge. That is the user's branch model.
- Building a separate bundle per environment (`scripts/ci/build.sh test|prod`, cms.md §3 "Environments and builds":
  "Rebuilt from the same commit with prod settings"). The same-origin layout makes one bundle valid everywhere, so it is
  built once and promoted (R7).
- CircleCI's npm cache keys. `actions/setup-node`'s npm cache is used in CI only. Release and deploy jobs install
  without a cache, so a poisoned cache entry from a PR can never reach a release (zizmor `cache-poisoning`).

## R2. Changelog: generated notes and the curated CHANGELOG (decision D1)

The constitution (Delivery Artifacts → `CHANGELOG.md`) requires a Keep-a-Changelog file whose entries are written for
users, "not as a commit dump", and that on release `[Unreleased]` becomes `[x.y.z] - YYYY-MM-DD` with `package.json`
bumped to match. Commit subjects here are `<type>(<feature>): <TaskID> <summary>`: useful for engineers, a commit dump
for users.

| Option | Constitution | Effort per release | Result |
|---|---|---|---|
| **A. Keep the curated file; release-please writes notes only to the GitHub Release (`skip-changelog: true`); the release workflow moves `[Unreleased]` to `[x.y.z] - date` in the release PR** | Complies as written; no amendment | None (automated) | Two records with different audiences: curated user-facing CHANGELOG, generated engineer-facing GitHub Release notes |
| B. release-please generates `CHANGELOG.md`, the curated file is dropped | Needs an amendment (Delivery Artifacts) | None | One record, a commit dump with task IDs |
| C. Curated file kept, generated notes appended to it | Ambiguous; two styles in one file | None | Mixed, hard to read |
| D. Curated file kept, `[Unreleased]` moved by hand in the release PR | Complies | A manual edit per release, easy to forget | Same as A with a human step |

**Recommendation: A.** It satisfies the constitution without an amendment, keeps the user-facing log the team already
writes, and the `ci-scripts` check (US3-3) stops a release PR whose CHANGELOG has no section for its version.
`scripts/ci/changelog.sh release <version>` does the move; it is idempotent, so it can run again each time
release-please regenerates its branch.

release-please `release-type: node` bumps `package.json` and `package-lock.json`; `bump-minor-pre-major` keeps breaking
changes at a minor bump while the version is `0.x`. The first version and when to go `1.0.0` are decision D3.

**Why release-please** rather than semantic-release or changesets: release-please is the only one of the three whose
unit of review is a PR (the release PR), which fits "merge the release PR to release"; semantic-release releases on
every push to `main` and needs a token that can push to a protected branch; changesets needs a changeset file per PR,
a new habit on top of Conventional Commits, which the team already uses.

## R3. Tokens: what `GITHUB_TOKEN` cannot trigger

Events caused by `GITHUB_TOKEN` start no new workflow run, except `workflow_dispatch` and `repository_dispatch`. Two
consequences:

1. **The tag and release** created by release-please would not start a `release: published` workflow. So the release
   workflow continues in the same run (it reads release-please's `release_created` output), builds and uploads the
   bundle, then **dispatches** `Deploy release` on the tag with `gh workflow run --ref vX.Y.Z` (allowed with
   `GITHUB_TOKEN` and `actions: write`). The dispatched run's ref is the tag, which lets the `test` environment and the
   WIF condition require a `v*` tag.
2. **The release PR**: its pushes by `GITHUB_TOKEN` start no `pull_request` run, so required checks never report on it.
   Recommended: a GitHub App (repository permissions: Contents RW, Pull requests RW, Issues RW; installed on the two
   repos), with `RELEASE_APP_CLIENT_ID` (variable) and `RELEASE_APP_PRIVATE_KEY` (secret) set on the repository. The
   workflow mints a one-hour installation token with `actions/create-github-app-token` and falls back to `GITHUB_TOKEN`
   when the variable is empty. A fine-grained PAT works too but is tied to a person and does not expire as quickly; an
   App is preferred. Without either, a maintainer closes and reopens the release PR to run the checks.

## R4. Skipping development cleanly

`vars.*` in a job-level `if:` resolves **repository and organization** variables only; environment variables become
available once the job runs in its environment. So `deploy-development` is gated by the repository variable
`DEVELOPMENT_DEPLOY_ENABLED == 'true'`. A skipped job creates no deployment record and needs no runner. Inside the job,
missing environment variables fail by name (`require_vars`).

## R5. Login on GitHub Actions

`google-github-actions/auth` (v3.0.0) exchanges the job's OIDC token through WIF and writes an `external_account`
credentials file with service-account impersonation (`create_credentials_file: true`, exported as
`GOOGLE_APPLICATION_CREDENTIALS`), the same shape `deploy.sh:63-75` writes on CircleCI, and removes it after the job.
`deploy.sh` keeps the CircleCI path (`CIRCLE_OIDC_TOKEN`) and otherwise requires that variable to name a file
(`lib.sh credentials_source`). The file is written to the workspace root; nothing uploads the workspace, and
`firebase.json` deploys `dist/` only.

`google-github-actions/setup-gcloud` (pinned gcloud `588.0.0`) is installed in deploy jobs so `hosting-release.sh` can
mint an access token with `gcloud auth print-access-token` for the Hosting REST API.

## R6. Concurrency vs CircleCI serial groups

`concurrency: { group: deploy-<env>, cancel-in-progress: false }` on the deploy jobs: one runs, one waits, an
in-progress deploy is never cancelled. Unlike a CircleCI serial group, GitHub keeps at most **one** pending run per
group: a third run cancels the waiting second one. For releases that is the wanted outcome (the newest release waits);
for production, a cancelled waiting promotion is simply started again. The smoke test's "another release is live" check
(`smoke.sh:80`) still guards against a deploy from outside the pipeline.

## R7. Release bundles and the same-origin rewrite (decision D2)

Runbook §7 (decision A, adopted 2026-10-21; cms-app-dev T020 at `a3b1f0f`): Hosting rewrites `/api/**` to Cloud Run
`cl-cms-api` in `us-central1`, and `.env.cms-test` sets `VITE_API_MODE=http` with an empty `VITE_API_BASE_URL`. Such a
bundle contains nothing environment-specific. `.env.cms-prod` still bakes `https://cms-api-next.curiouslearning.net`.

`release-bundle.sh build` therefore reads both committed files the way Vite does (`vite_setting`):

- **Same settings** → `build.sh prod` once (the strictest guard: http only). `BUNDLES` maps `test` and `prod` to the
  same file. Production deploys the file test smoke-tested.
- **Different settings** → `build.sh test` and `build.sh prod`, both from the tag in the release run. `BUNDLES` maps each
  environment to its own file and records the two settings. Production still deploys a file built at release time,
  never at promotion time, and its log says it is not the file test ran.

Every deploy runs `check_bundle <env>` (`deploy.sh:32`), so a bundle that doesn't match the target's committed settings
is refused whichever way it was built.

**D2 (user)**: (a) prod moves to the same rewrite and an empty base: one bundle, true build-once/promote; or (b) prod
keeps its own API host: two bundles per release, prod's never tested as such in test. **Recommended: (a).**
`firebase.json` is shared by both sites, so the prod site already gets the `/api/**` rewrite and needs a `cl-cms-api`
service in its own project anyway (contract §3.1), and the same-origin cookie (`__session`, runbook F1) is the reason
for the layout in the first place. The change is one line in `.env.cms-prod` (cms-app-dev) plus the prod API's
`CORS_ORIGINS`/`PUBLIC_API_BASE` (express-api-dev).

`check_settings` read an empty value as "missing" (`lib.sh:76-77`), so `build.sh test` refused the T020 file
(`test-ci.sh`: 1 of 46 failing at the merge `83211a9`). Runbook F5: `setting_assigned` checks that the file assigns the
key (any spelling Vite accepts: `export`, spaces, `:`), and an empty `VITE_API_BASE_URL` then means same origin.
`VITE_API_MODE` must still be non-empty.

firebase-tools checks that the Cloud Run service named in a `run` rewrite exists when it deploys (runbook §6.4). That
needs `run.services.get` on `cl-cms-api` in the site's project: the current deployer has it through
`roles/run.developer`; the proposed `cl-cms-web-deployer` gets `roles/run.viewer` on the service (contract §3.1).

`/health/*` is not under `/api`, so it is not rewritten. Through Hosting the smoke test calls `/api/me` (200, JSON,
not `index.html`); the API's own pipeline checks `/health/ready` on the Cloud Run URL directly.

## R8. Hosting rollback

The Hosting REST API: `GET v1beta1/sites/<site>/channels/live` returns the live `release.version.name`; `POST
v1beta1/sites/<site>/channels/live/releases?versionName=<that name>` makes an earlier version live again (the API behind
the console's Rollback, and what runbook §9 does with `hosting:clone`). `hosting-release.sh before` records the live
version, `after` records the one this job made live, `rollback` restores the first only if the live one is still the
second, then checks. Calls carry the token in a header file, never on a command line (as the API's
`smoke-test.sh:64-77`).

## R9. Proving a release was tested

A deploy job that runs in an environment creates a GitHub deployment for the run's commit, and its status becomes
`success` only if the whole job (deploy, smoke) passed. `check-release.sh production` reads the newest `test`
deployment for the tag's commit (`GET /repos/{repo}/deployments?environment=test&sha=…`) and its newest status, and
refuses anything but `success`. This guards against accidents, not against a maintainer with write access (who could
also forge a deployment status); the real gate is the `production` environment's reviewers and the WIF condition, as
the restricted context was on CircleCI (cms.md §3).

## R10. Pins (looked up 2026-10-21; each release at least two weeks old)

| Tool | Version | Pin |
|---|---|---|
| actions/checkout | v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| actions/setup-node | v7.0.0 | `820762786026740c76f36085b0efc47a31fe5020` |
| actions/upload-artifact | v7.0.1 | `043fb46d1a93c77aae656e7c1c64a875d1fc6a0a` |
| actions/download-artifact | v8.0.1 | `3e5f45b2cfb9172054b4087a40e8e0b5a5461e7c` |
| google-github-actions/auth | v3.0.0 | `7c6bc770dae815cd3e89ee6cdf493a5fab2cc093` |
| google-github-actions/setup-gcloud | v3.0.1 | `aa5489c8933f4cc7a4f7d45035b3b1440c9c10db`, gcloud `588.0.0` |
| googleapis/release-please-action | v5.0.0 | `45996ed1f6d02564a971a2fa1b5860e934307cf7` |
| actions/create-github-app-token | v3.2.0 | `bcd2ba49218906704ab6c1aa796996da409d3eb1` |
| shellcheck | 0.11.0 linux x86_64 tar.xz | SHA-256 `8c3be12b…4e227198` (as `.circleci/config.yml:71`) |
| actionlint | 1.7.12 linux amd64 | SHA-256 `8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8` |
| zizmor | 1.30.1 x86_64-unknown-linux-gnu | SHA-256 `e65324f4430c2717591937edcec90ccbefaf14c174f8ec9415e03ca875b46e1a` |
| Node | 22.23.3 (as `cimg/node:22.23.3`) | `node-version` |
| firebase-tools | 15.32.1 | unchanged, `lib.sh:9` |

Runner: `ubuntu-24.04` (not `ubuntu-latest`), so an image change is a reviewed edit.
