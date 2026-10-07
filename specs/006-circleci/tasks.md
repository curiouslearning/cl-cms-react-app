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
- [ ] T006 Delivery: `npm run verify`; CHANGELOG; `test-plan.md`

## Dependencies

T001 → T002 → T003 (uses `lib.sh`, `firebase.json`) → T004 (runs the scripts) → T005 → T006.
