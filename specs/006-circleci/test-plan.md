# Test Plan: CircleCI Pipeline and Firebase Hosting Deploys

**Feature**: `specs/006-circleci/` | **Branch**: `006-circleci` | **Date**: 2026-10-07
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (offline checks); live checks pending the first CircleCI runs

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- The CircleCI pipeline (`.circleci/config.yml`): triggers, jobs, contexts, caches, pinned versions.
- Per-environment build settings and the prod `http`-only guard (`.env.cms-*`, `scripts/ci/build.sh`, `lib.sh`).
- Keyless deploy (`scripts/ci/deploy.sh`), the live smoke test (`scripts/ci/smoke.sh`), the Hosting config
  (`firebase.json`), and the docs (`docs/deploy.md`, `env.README.md`).

### Out of scope

- App behavior: no `src/` file changed, so the existing 1460 Jest cases cover the app unchanged.
- Anything needing CircleCI, Google Cloud or Firebase accounts: this agent can reach none of them, and nothing was
  deployed. Those checks are listed in §5 for the first real runs.

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| Config validation | CircleCI CLI 1.2.0 `config validate` and `config process` | `.circleci/config.yml` |
| Script syntax | `bash -n` (also run by `gates`); shellcheck not installed locally (run by `gates` if the image has it) | `scripts/ci/*.sh` |
| Script behavior | The scripts run in Git Bash with real builds, positive and negative cases | `scripts/ci/*.sh` |
| Hosting rules | firebase-tools 15.32.1: Hosting emulator (rewrites) and its engine superstatic (headers; research R5), with `smoke.sh` against them | `firebase.json` |
| Keyless auth (offline) | The credential file `deploy.sh` writes, loaded by firebase-tools' google-auth-library 9.15.1 | `scripts/ci/deploy.sh` |
| App gates | `npm run verify` at every commit | whole repo |

**Environments**: Windows 11, Git Bash, Node 22.23.2, firebase-tools 15.32.1 (scratch install, not in the repo).
CI target: `cimg/node:22.23.3` (Linux).

## 3. Traceability Matrix

There are no Jest cases for this feature (no app behavior; plan, Constitution III). Each criterion maps to the check
that was run, or to the live check in §5 where it can only be shown on CircleCI.

| Story | Acceptance criterion | Verified by | Target file | Status |
| ----- | -------------------- | ----------- | ----------- | ------ |
| US1 | 1. Any branch/PR: `gates` runs `npm ci` + `npm run verify`; a failing gate fails the job | `config process`: `gates` has no branch filter (all branches) and runs `npm ci`, `npm run verify` (CircleCI's shell is `bash -eo pipefail`). Live: §5 L1 | `.circleci/config.yml` | ✅ config; ⏳ live |
| US1 | 2. `smoke:prod` not run | Config review: no step calls it | `.circleci/config.yml` | ✅ |
| US1 | 3. CI scripts syntax-checked; both deploy builds built and checked | `gates` steps "Check the CI scripts" and "Check the test and prod deploy builds"; both builds run locally and pass their bundle checks | `.circleci/config.yml`, `build.sh` | ✅ |
| US2 | 1. `main` + gates green → build with test settings, deploy to `$FIREBASE_SITE` in `$GOOGLE_PROJECT_ID`, message with the SHA | `config process`: `deploy-test` requires `gates`, `branches: only: main`, context `cl-cms-test`. `deploy.sh test` with a stub `npx`: runs `target:apply hosting app $FIREBASE_SITE --project …` and `deploy --only hosting:app --project … --non-interactive --message "cl-cms-app <sha> (<tag>), test settings, CircleCI build …"`. Live: §5 L2 | `.circleci/config.yml`, `deploy.sh` | ✅ offline; ⏳ live |
| US2 | 2. Smoke: `$APP_URL` (fallback `web.app`) 200, references the new entry, entry 200, deep link 200 | `smoke.sh` against superstatic serving `dist` with `firebase.json`: passes; with `APP_URL` unreachable and a fallback: warns, then passes on the fallback; against an older release: fails (entry not referenced, entry 200 as HTML, deep link stale) after the retries; against a server without the rules (python http.server): fails on the headers and the deep link's 404; nothing configured: fails | `smoke.sh` | ✅ |
| US2 | 3. Other branches and tags: no `deploy-test` | `config process`: `deploy-test` has `branches: only: main` and no tag filter (CircleCI skips tag builds for it) | `.circleci/config.yml` | ✅ |
| US2 | 4. Keyless auth; token in a temp dir removed after; never printed | `deploy.sh` with a stub `npx`: the temp dir is mode 700, `oidc-token` and `credentials.json` mode 600; the credential file is `type: external_account` with the pool/provider audience, STS token URL, impersonation URL and `credential_source.file`; the dir is gone after the script exits; the token never appears in the output. google-auth-library 9.15.1 loads it as an `IdentityPoolClient` (`source/file sa-impersonation/true`) and sends the token to `sts.googleapis.com` (400 `invalid_target` for the fake pool, as expected). With the real `npx` (fake token): firebase-tools 15.32.1 fails at "Failed to authenticate", proving it takes the credential file and nothing else | `deploy.sh` | ✅ offline; ⏳ live exchange |
| US3 | 1. Tag `vX.Y.Z`: gates → `hold-prod` → `deploy-prod` (`cl-cms-prod`), prod settings, deploy, smoke | `config process`: `gates` has the tag filter; `hold-prod` is `type: approval`, requires `gates`; `deploy-prod` requires `hold-prod`, context `cl-cms-prod`; both ignore all branches and take only the tag regex. Live: §5 L4 | `.circleci/config.yml` | ✅ config; ⏳ live |
| US3 | 2. Prod settings say mock → fails before building | `.env.cms-prod` edited to `mock`: `build.sh prod` → "error: .env.cms-prod sets VITE_API_MODE='mock'; prod only takes http builds", exit 1, no build | `build.sh` | ✅ |
| US3 | 3. Prod bundle not `http` → fails before deploying | A bundle built with `VITE_API_MODE=mock` in the shell and `--mode cms-prod`: `check_bundle prod` and `deploy.sh prod` → "the bundle in dist is in 'mock' mode; prod only takes http builds", exit 1, before any firebase command. `build.sh prod` itself clears the shell variable, so the same override yields an `http` build | `lib.sh`, `deploy.sh`, `build.sh` | ✅ |
| US3 | 4. Non-matching tags: no prod job | Tag filter `/^v\d+\.\d+\.\d+$/` (CircleCI matches the whole tag): `v1.2`, `release-1`, `v1.2.3-rc1` don't match. Live: §5 L5 | `.circleci/config.yml` | ✅ config |
| US3 | 5. `main` without a tag: no prod job | `hold-prod`/`deploy-prod` have `branches: ignore: /.*/` | `.circleci/config.yml` | ✅ |
| US4 | 1. Unknown path → 200 `index.html` | Emulator (15.32.1) and superstatic: `/languages` and `/nope/deep/x` → 200 with the entry reference | `firebase.json` | ✅ |
| US4 | 2. `index.html`, `prefetch.json`, deep links: `no-cache` | superstatic: `/` → `no-cache`; `smoke.sh` checks `/` live on every deploy | `firebase.json` | ✅; ⏳ live |
| US4 | 3. `/assets/**`: `public, max-age=31536000, immutable` | superstatic: an asset → that value (the later rule overrides `**`); `smoke.sh` checks it live on every deploy | `firebase.json` | ✅; ⏳ live |
| US4 | 4. nosniff, Referrer-Policy, X-Frame-Options SAMEORIGIN, Permissions-Policy; no CSP | superstatic: all four present on `/` and an asset; `firebase.json` has no CSP | `firebase.json` | ✅ |
| US5 | 1. Settings committed; `.env.local` can't change a deploy build | Local `.env.local` sets `VITE_API_MODE=http`; `build.sh test` still bakes in `mock` and the test URL. A `.env.cms-prod.local` stops the build. A `VITE_API_BASE_URL` shell override caught by `check_bundle test` when the build bypasses `build.sh` | `.env.cms-*`, `build.sh` | ✅ |
| US5 | 2. `docs/deploy.md` and `env.README.md` | Review: pipeline, jobs, scripts, hosting rules, context variables, deployer grants and APIs, outside-the-repo setup, release and rollback, errors; env.README §3 covers the deployed builds | docs | ✅ |
| US5 | 3. `npm run dev`, `npm test`, `npm run verify` unchanged | `npm run verify` passes at every commit; Jest loads no `.env` file; `npm run build`/`size` use mode `production` (no `.env.production`); `CI=true` only changes Jest's worker count (`--showConfig`: 2 vs 23) | `jest.config.js` | ✅ |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Custom domain not connected | `smoke.sh` with `APP_URL=http://127.0.0.1:1`: warning, then the fallback passes | ✅ |
| Missing context variables | `deploy.sh test` with none set: one error naming all seven | ✅ |
| No `CIRCLE_OIDC_TOKEN` | `deploy.sh test`: "CIRCLE_OIDC_TOKEN is not set: the job must use a context …" | ✅ |
| Unknown environment | `build.sh staging`, `deploy.sh qa`: "unknown environment …" | ✅ |
| `.env.cms-prod.local` present | `build.sh prod`: refuses | ✅ |
| Quoted value in the settings file (`"http"`) | `build.sh prod`: accepted, bundle check passes | ✅ |
| Bundle shape changed | `check_bundle prod` on a bundle without inlined settings: "could not read one VITE_API_MODE value … update baked_setting", exit 1 | ✅ |
| Test bundle with a wrong API URL | `check_bundle test`: names both values and the file's, exit 1 | ✅ |
| Every address unreachable | `smoke.sh`: fails after the retries | ✅ |

## 5. Live checks for the first CircleCI runs (not possible here)

- [ ] L1: a PR branch runs `gates` only; a deliberately failing test fails it.
- [ ] L2: the first merge to `main` runs `deploy-test`: the token exchange and impersonation succeed (firebase-tools
      with an `external_account` credential file has not been run against real Google Cloud), the release appears in
      the Firebase console with the SHA in its message, and the smoke test passes.
- [ ] L3: the smoke test passes on `https://cms-test.curiouslearning.net` once the domain is connected (until then it
      warns and checks `cl-cms-test.web.app`). In particular, production Hosting sends `immutable` for `/assets/**`
      and `no-cache` elsewhere (the header rule order, research R5).
- [ ] L4 (phase C): a `v0.x.y` tag stops at `hold-prod`; approval by a security-group member runs `deploy-prod`;
      someone outside the group can't.
- [ ] L5: a tag like `v0.1` or `v0.1.0-rc1` starts no job at all (no job's tag filter matches it).
- [ ] L6: the deployed mock site works in a browser (sign-in role picker, Languages, a game preview in the
      `mock-preview.html` iframe).

## 6. Results

### Latest `npm run verify` (branch tip)

| Gate | Result | Notes |
| ---- | ------ | ----- |
| lint | ✅ | oxlint, 0 errors |
| typecheck | ✅ | `tsc -b` |
| test | ✅ 1460/1460 | 90 suites; also 1460/1460 with `CI=true` (2 workers), 65 s |
| build | ✅ | |
| size | ✅ 134.47 kB | budget 150 kB; chunk graph sound (47 chunks) |

Also: `circleci config validate` → "Config file at .circleci/config.yml is valid." (CLI 1.2.0); `bash -n` on all four
scripts passes.

### Coverage (`npm run test:coverage`)

No source file changed; the totals are the existing suite's.

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| All files | 94.8% | 86.79% | 96.53% | 96.81% |

## 7. Known Gaps & Risks

- **Live auth is untested.** firebase-tools 15.32.1 reads `GOOGLE_APPLICATION_CREDENTIALS` through google-auth-library
  9.15.1, which supports external accounts, and its `autoAuth` tolerates the missing account email (code read and the
  offline exchange attempt above), but the first `deploy-test` is the first real proof (§5 L2).
- **`firebase.projects.get`**: firebase-tools checks and uses it. `roles/firebasehosting.admin` is expected to include
  it; if not, add `roles/firebase.viewer` (docs/deploy.md §3).
- **Header rule order in production Hosting**: verified in superstatic; the smoke test fails `deploy-test` if
  production differs.
- **Windows emulator**: it applies no header rules on Windows (superstatic's path handling); documented, Linux and
  production unaffected.
- **A missing `/assets/` file falls back to `index.html` with `immutable`**: only a stale client can request one;
  research R5.
- **No CSP**: left for a later change that tests one in a browser against both builds.
- **shellcheck** didn't run locally (not installed) and isn't in `cimg/node`; `bash -n` runs everywhere.

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | cms-app-dev agent | 2026-10-07 | Ready for QA |
| QA | | | |
| Reviewer | | | |
