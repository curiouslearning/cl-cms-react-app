# Feature Specification: CircleCI Pipeline and Firebase Hosting Deploys

**Feature Branch**: `006-circleci`

**Created**: 2026-10-07

**Status**: Draft

**Input**: Orchestrator, task P2 (approved by the user 2026-10-07), with the background in
`ai-workspaces/cms.md` §3 (layout, environments, pipelines, "Proving CI/CD on the mock build") and §7.13 (build
settings): "Add a CircleCI pipeline to cl-cms-app (GitHub `curiouslearning/cl-cms-react-app`) that verifies, builds and
deploys the SPA to Firebase Hosting", under the shared pipeline contract that the API repo also follows.

## Clarifications

### Session 2026-10-07

All answers come from the task's shared pipeline contract and cms.md; none needed a new product decision.

- Q: Where do the per-environment build settings live? → A: In the repo (non-secret, reviewable), not in CircleCI.
  Test (for now): `VITE_API_MODE=mock`, `VITE_API_BASE_URL=https://cms-api-test.curiouslearning.net`. Prod:
  `VITE_API_MODE=http`, `VITE_API_BASE_URL=https://cms-api-next.curiouslearning.net`.
- Q: Which builds may reach prod? → A: Never a mock-mode build. The prod job fails if the prod settings or the built
  bundle say anything but `http`.
- Q: How does CI log in to Google Cloud? → A: Keylessly: the job's CircleCI OIDC token is exchanged through Workload
  Identity Federation for the deployer service account. No Firebase CI token, no service-account key, no secret in
  CircleCI or the repo.
- Q: When does each environment deploy? → A: `gates` on every branch and PR. `main` deploys to test automatically.
  Prod only from a tag `vX.Y.Z`, after a manual approval (`hold-prod`), with the restricted `cl-cms-prod` context.
- Q: Which site is deployed? → A: `$FIREBASE_SITE` from the context, through the hosting target `app`, so one
  `firebase.json` serves the test project's default site and the prod project's additional site `cl-cms-prod`.
- Q: What does the smoke test accept as "deployed"? → A: `$APP_URL` (or `https://$FIREBASE_SITE.web.app` while the
  custom domain isn't connected) answers 200 and its `index.html` references the entry script just built.

### Session 2026-10-07 (QA round 1; TL decisions)

- Q: What may a request for a missing file under `/assets/` return? → A: Never `index.html` with 200, and nothing
  cached long-term that could break a later rollback (a rollback brings back the same hashed names). Only paths
  outside `/assets/` get the SPA fallback.
- Q: May a tag on a commit that isn't on `main` reach prod? → A: No. `deploy-prod` refuses a tagged commit that isn't
  an ancestor of `origin/main`.
- Q: May two deploys to one site overlap? → A: No: the deploy jobs run in a CircleCI serial group per site.
- Q: How is prod rolled back? → A: Only through the pipeline (re-run an earlier tag's workflow), so every live release
  is one the pipeline built and checked.
- Q: A Content-Security-Policy? → A: A later, separate spec.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Every change is checked (Priority: P1)

A developer pushes a branch or opens a PR; CircleCI runs the same quality gates as `npm run verify` and reports
pass or fail on the commit.

**Why this priority**: nothing may deploy unless the gates pass, and reviewers need the result on every PR.

**Independent Test**: Push a branch with a failing test; the `gates` job fails and no deploy job runs.

**Acceptance Scenarios**:

1. **Given** a push to any branch (or a PR), **When** the pipeline runs, **Then** `gates` installs with `npm ci` and
   runs `npm run verify` (lint, typecheck, test, build, size); any failing gate fails the job.
2. **Given** the same run, **Then** `smoke:prod` (which needs a local browser) is not run.
3. **Given** the same run, **Then** the CI shell scripts are syntax-checked, and both per-environment builds are
   built and checked as the deploy jobs would build them, so a change that breaks a deploy build fails on the PR.

---

### User Story 2 - Merging to main updates the test site (Priority: P1)

When a change merges to `main` and the gates pass, the test site (`cms-test.curiouslearning.net`) is rebuilt with
the test settings and deployed, then checked.

**Why this priority**: it is how the team and QA see the current CMS (cms.md §3, M18: proving CI/CD on the mock build).

**Independent Test**: Merge to `main`; the `deploy-test` job deploys and its smoke test passes against the site.

**Acceptance Scenarios**:

1. **Given** a commit on `main` whose `gates` passed, **When** `deploy-test` runs with context `cl-cms-test`,
   **Then** it builds with the committed test settings and deploys `dist` to `$FIREBASE_SITE` in
   `$GOOGLE_PROJECT_ID`, with a release message that contains the commit SHA.
2. **Given** the deploy finished, **When** the smoke test runs, **Then** it passes only if `$APP_URL` (or
   `https://$FIREBASE_SITE.web.app` when `$APP_URL` can't be reached or doesn't answer 200) answers 200 with an
   `index.html` that references the entry script just built, that entry script answers 200, a deep link (an app
   route with no file behind it) answers 200 with the same `index.html`, and a missing file under `/assets/` answers
   404.
3. **Given** a push to any other branch, or a tag, **Then** `deploy-test` does not run.
4. **Given** any deploy job, **Then** it authenticates without a stored secret (OIDC → Workload Identity Federation →
   the deployer service account), keeps the token and credential files in a temporary directory that is removed when
   the step ends, and never prints the token.

---

### User Story 3 - A tagged release reaches prod only after approval (Priority: P2)

A release manager tags a commit `vX.Y.Z`; after the gates pass, someone in the prod context's security group approves
`hold-prod`, and the same commit is rebuilt with the prod settings and deployed to the prod site.

**Why this priority**: needed from phase C (cms.md §7.12); until someone tags, this path is inert.

**Independent Test**: Push tag `v0.1.0`; `gates` runs, `hold-prod` waits; after approval `deploy-prod` builds with
the prod settings, deploys and smoke-tests.

**Acceptance Scenarios**:

1. **Given** a tag matching `^v\d+\.\d+\.\d+$`, **When** the pipeline runs, **Then** `gates` runs, then `hold-prod`
   waits for approval, then `deploy-prod` (context `cl-cms-prod`) builds with the committed prod settings, deploys to
   `$FIREBASE_SITE` in `$GOOGLE_PROJECT_ID`, and runs the same smoke test as US2.
2. **Given** the committed prod settings say `VITE_API_MODE` is anything but `http`, **When** the prod build starts,
   **Then** the job fails before building or deploying.
3. **Given** a prod bundle whose baked-in API mode is not `http` (for example an environment variable overrode the
   committed file), **When** the build check or the deploy step runs, **Then** the job fails before deploying.
4. **Given** a tag that doesn't match (for example `v1.2`, `release-1`, `v1.2.3-rc1`), **Then** no prod job runs.
5. **Given** a commit on `main` (no tag), **Then** no prod job runs.
6. **Given** a `vX.Y.Z` tag on a commit that isn't an ancestor of `origin/main`, **When** `deploy-prod` runs,
   **Then** it fails before deploying.
7. **Given** two deploy jobs for the same site (two merges in quick succession, or a re-run), **Then** they run one
   after the other, never at the same time.

---

### User Story 4 - The hosted app behaves like a single-page app and caches safely (Priority: P2)

Staff open any CMS address directly or reload it; they always get the current app, and returning visitors load the
unchanged hashed files from cache.

**Why this priority**: a stale `index.html` would reference hashed files that a new deploy removed, and the app would
fail to start.

**Independent Test**: Serve `dist` with the committed `firebase.json` (the Firebase Hosting emulator) and request `/`,
a deep link and an entry asset.

**Acceptance Scenarios**:

1. **Given** a path outside `/assets/` with no file behind it (for example `/languages`), **When** it is requested,
   **Then** Hosting answers 200 with `index.html`.
2. **Given** `index.html`, `prefetch.json` or a deep link, **Then** the answer carries `Cache-Control: no-cache`.
3. **Given** a hashed file under `/assets/`, **Then** the answer carries `Cache-Control: public, max-age=600`
   (research R5: the same rule would also attach to a 404 there, so the lifetime is kept short).
4. **Given** any answer, **Then** it carries `X-Content-Type-Options: nosniff`, `Referrer-Policy:
   strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN` (the mock build frames its own `mock-preview.html`)
   and a `Permissions-Policy` that turns off device features the CMS doesn't use. No Content-Security-Policy is added
   (see research R5).
5. **Given** a missing file under `/assets/` (for example after a newer release removed it), **Then** Hosting answers
   404, never `index.html` with 200, and nothing about it is cached for longer than the asset lifetime in scenario 3.

---

### User Story 5 - Settings and the pipeline are documented (Priority: P3)

A developer or the user can see what each environment is built with, what the pipeline does, which CircleCI context
variables and GCP roles it needs, and how to release to prod.

**Acceptance Scenarios**:

1. **Given** the repo, **Then** the test and prod build settings are committed files, and a local `.env.local` cannot
   change what a deploy build bakes in.
2. **Given** `docs/deploy.md`, **Then** it describes the pipeline, each job, the context variables, the deployer's
   GCP roles, the outside-the-repo setup, and the release steps; `env.README.md` describes the per-environment
   settings.
3. **Given** the new settings files, **Then** `npm run dev`, `npm test` and `npm run verify` behave as before.

### Edge Cases

- The custom domain isn't connected yet (DNS or certificate pending): the smoke test falls back to
  `https://$FIREBASE_SITE.web.app` and says so in the job log.
- A required context variable is missing: the step fails at once and names it (no partial deploy).
- `CIRCLE_OIDC_TOKEN` is absent (a job without a context): the deploy step fails with that reason.
- A local `.env.cms-test.local` / `.env.cms-prod.local` exists: the build script refuses to build (it would override
  the committed settings).
- The bundle format changes so the baked-in settings can't be found: the check fails closed (no deploy) and says so.
- A settings file written with spaces around `=`, `export`, quotes or a trailing comment: read exactly as Vite reads it.
- A deploy fails: firebase-tools' `firebase-debug.log`, with every token removed, is kept as a job artifact.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `.circleci/config.yml` (`version: 2.1`) MUST define `gates` on every branch and on `vX.Y.Z` tags,
  `deploy-test` on `main` only, and `hold-prod` (`type: approval`) → `deploy-prod` on `vX.Y.Z` tags only.
- **FR-002**: `gates` MUST run `npm ci` and `npm run verify`, not `smoke:prod`, and MUST check the CI scripts and both
  per-environment builds.
- **FR-003**: Deploy jobs MUST use context `cl-cms-test` (test) or `cl-cms-prod` (prod) and read only the contract's
  context variables.
- **FR-004**: GCP auth MUST be keyless (CircleCI OIDC → WIF → `$OIDC_SERVICE_ACCOUNT_EMAIL`), through an
  external-account credential file named by `GOOGLE_APPLICATION_CREDENTIALS`, with the token in a temporary directory.
- **FR-005**: Per-environment build settings MUST be committed files, read the way Vite reads them; the prod build
  MUST fail when they, or the built bundle, say anything but `http`.
- **FR-006**: `firebase.json` MUST serve `dist` through hosting target `app` with the SPA fallback, the cache headers
  and the security headers of US4.
- **FR-007**: Deploys MUST use a pinned `firebase-tools` version (via `npx`), `--only hosting:app`,
  `--non-interactive`, and a release message with the commit SHA.
- **FR-008**: After each deploy a smoke test MUST check the live site as in US2 scenario 2.
- **FR-009**: Images and tools MUST be pinned to exact versions; the npm cache MUST be keyed on `package-lock.json`.
- **FR-010**: Non-trivial shell MUST live in `scripts/ci/*.sh`, never use `set -x`, and pass `bash -n`.
- **FR-011**: `docs/deploy.md` and `env.README.md` MUST document the pipeline and settings (US5).
- **FR-012**: `deploy-test` and `deploy-prod` MUST each run in a serial group; `deploy-prod` MUST refuse a commit that
  isn't on `origin/main`.
- **FR-013**: The CI scripts MUST pass `shellcheck` (pinned version, run by `gates`).
- **FR-014**: On a failed deploy, `firebase-debug.log` MUST be stored as an artifact only after every token in it is
  redacted.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The config parses and matches the CircleCI schema (or, where schema validation isn't available, parses as
  YAML and is reviewed against FR-001 to FR-014).
- **SC-002**: The `firebase.json` behavior of US4 is shown locally with the pinned `firebase-tools`' Hosting engine
  (its emulator, or superstatic, which the emulator runs), using the same smoke script the pipeline runs, and on every
  deploy by that smoke script against the live site.
- **SC-003**: The prod guard rejects a mock prod setting and a mock prod bundle (shown by running the scripts).
- **SC-004**: `npm run verify` passes at every commit, size gate included.

## Assumptions

- The CircleCI project, contexts, GCP projects, WIF pool and provider, deployer service account and Firebase sites
  are set up by the user (cms.md §7.4–7.8, §7.12). Nothing is deployed from this branch.
- `firebase-tools` is a deploy tool used only in CI, run with `npx` at a pinned version; it is not added to
  `package.json` (research R3).
- The test site switches to `VITE_API_MODE=http` later by editing the committed test settings (one-line change).
