---
description: "Task list for the CircleCI pipeline and Firebase Hosting deploys"
---

# Tasks: CircleCI Pipeline and Firebase Hosting Deploys

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md)

**Tests**: no app behavior changes, so no Jest specs (plan, Constitution III). Each task records how it was verified
(script runs, emulator, `bash -n`); `test-plan.md` collects them. `npm run verify` passes at every commit.

## Format: `[ID] [Story] Description`

## Phase 1: Build settings

- [X] T001 [US3][US5] Committed per-environment settings `.env.cms-test` (mock, test API URL) and `.env.cms-prod`
  (http, prod API URL); `scripts/ci/lib.sh` (strict mode, `die`, required-variable check, entry-chunk and baked-in
  setting readers) and `scripts/ci/build.sh <test|prod>` (unset `VITE_*`, refuse `.env.cms-*.local`, refuse a non-`http`
  prod setting, `npm run build -- --mode cms-<env>`, check the baked-in mode and URL); `.gitattributes` (`*.sh` LF);
  `env.README.md` and `.env.example` describe the deploy settings. Verify: both builds pass; a mock prod file, a
  `VITE_API_MODE=mock` shell override and a `.env.cms-prod.local` each fail

## Phase 2: Hosting

- [X] T002 [US4] `firebase.json` (target `app`, public `dist`, `** → /index.html`, `no-cache` + security headers on
  `**`, `immutable` on `/assets/**`); `.gitignore` gains `.firebase/` and `.firebaserc`. Verify with the pinned
  firebase-tools' Hosting emulator (rewrites) and its engine superstatic (headers; research R5): `/`, a deep link and an
  asset answer as US4 says

## Phase 3: Deploy

- [X] T003 [US2][US3] `scripts/ci/deploy.sh <test|prod>` (required context variables, OIDC token → temp dir,
  external-account credential file, `GOOGLE_APPLICATION_CREDENTIALS`, bundle re-check, `target:apply`, `firebase deploy
  --only hosting:app --non-interactive --message` with the SHA) and `scripts/ci/smoke.sh` (entry from `dist`, `$APP_URL`
  then `web.app` fallback, `/`, entry asset, deep link, headers, retries). Verify: `bash -n`; smoke against the emulator
  passes, and fails against a stale `dist`; missing variables fail by name; the credential file loads as an external
  account offline

## Phase 4: Pipeline

- [X] T004 [US1][US2][US3] `.circleci/config.yml`: `cimg/node:22.23.3`, npm cache on `package-lock.json`, `gates`
  (npm ci, verify, `bash -n` on the CI scripts, both env builds), `deploy-test` (main, `cl-cms-test`), `hold-prod`
  (approval) → `deploy-prod` (`cl-cms-prod`) on `vX.Y.Z` tags; `jest.config.js` caps workers at 2 under `CI=true`.
  Verify: YAML parses and validates against the CircleCI schema (or `circleci config validate` if available); filters
  reviewed against FR-001

## Phase 5: Docs and delivery

- [X] T005 [US5] `docs/deploy.md` (pipeline, jobs, context variables, deployer roles, outside-the-repo setup, releasing
  to prod, rollback) and a README link
- [X] T006 Delivery: `npm run verify`; CHANGELOG; `test-plan.md`

## Dependencies

T001 → T002 → T003 (uses `lib.sh`, `firebase.json`) → T004 (runs the scripts) → T005 → T006.

## Phase 6: QA round 1 (defects D1–D5 and doc fixes; TL decisions in spec Clarifications)

- [X] T007 Fix T001/T003 (D1): shellcheck 0.11.0 exits 0 on `scripts/ci/*.sh` (SC2034 at `lib.sh`, SC2016 at
  `deploy.sh`, each disabled with a reason); `gates` installs shellcheck 0.11.0 (SHA-256 checked) and runs it
  (research R11)
- [X] T008 Fix T001 (D3): read the settings files with Vite's `loadEnv` (copy of the committed file, `VITE_*` shell
  variables ignored); both keys required; `scripts/ci/test-ci.sh` covers `KEY = value`, `export`, quotes, trailing
  comments and repeated keys, and the prod guard; `gates` runs it (research R2)
- [X] T009 Fix T002/T003 (D2): rewrite `!/assets/**` (not `**`); `/assets/**` `public, max-age=600`; `404.html`
  `no-cache`; `smoke.sh` requires 404 for a missing `/assets/` file and the new asset lifetime; docs: the caching
  trade-off, rollback through the pipeline only (research R5)
- [X] T010 Fix T004/T003 (D4): `deploy-test` and `deploy-prod` in serial groups; the smoke test's stale-release
  handling (3 attempts, explanation) (research R6, R8)
- [X] T011 Fix T003 (D5): `deploy.sh prod` refuses a commit that isn't an ancestor of `origin/main` (research R9)
- [X] T012 Fix T003/T004: on a failed deploy, a token-scrubbed `firebase-debug.log` is stored as an artifact
  (research R10)
- [X] T013 Fix T005: `docs/deploy.md`: who can approve `hold-prod` (anyone; the prod jobs fail for approvers outside
  the context's security group), `SOURCE_AR_REPO` is API-only
- [X] T014 Records: test plan (QA round 1), CHANGELOG

## Phase 7: QA round 2 (re-verification findings N1–N4)

- [ ] T015 Fix T012 (N3): `deploy.sh`'s exit cleanup never depends on errexit (`set +e` first); the temporary
  credentials and the original `firebase-debug.log` are removed first, unconditionally, before any scrubbing; the
  cleanup lives in `lib.sh` (`deploy_cleanup`) and `test-ci.sh` shows that a failing scrub (artifact path pre-created
  as a directory) leaves no token, no credentials and no unscrubbed log
- [ ] T016 Fix T012 (N2): the scrubber redacts any JSON or form field whose name contains `token`, `secret` or
  `password` (camelCase included, case-insensitive: `accessToken`, `idToken`, `refreshToken`, `token`,
  `subjectToken`, `client_secret`, …); `test-ci.sh` cases
- [ ] T017 Fix T008 (N4): `check_settings` refuses `$` (Vite's `${…}` / `$VAR` expansion) in the lines that set
  `VITE_API_MODE` or `VITE_API_BASE_URL`, so the committed settings are literal; corrected `vite_setting` comment;
  `test-ci.sh` cases
- [ ] T018 Fix T005/T007/T008 (N1): `docs/deploy.md` describes the current `gates` steps (shellcheck installed and
  required; `test-ci.sh` as its own step)
- [ ] T019 Records: test plan (QA round 2), CHANGELOG
