# Test Plan: CircleCI Pipeline and Firebase Hosting Deploys

**Feature**: `specs/006-circleci/` | **Branch**: `006-circleci` | **Date**: 2026-10-07 (updated after QA rounds 1 and 2)
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for re-QA (offline checks); live checks pending the first CircleCI runs

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- The CircleCI pipeline (`.circleci/config.yml`): triggers, jobs, contexts, serial groups, caches, pinned versions,
  artifacts.
- Per-environment build settings, how they are read, and the prod `http`-only guard (`.env.cms-*`,
  `scripts/ci/build.sh`, `lib.sh`, `test-ci.sh`).
- Keyless deploy and the prod `main`-only rule (`scripts/ci/deploy.sh`), the live smoke test (`scripts/ci/smoke.sh`),
  the Hosting config (`firebase.json`), and the docs (`docs/deploy.md`, `env.README.md`).

### Out of scope

- App behavior: no `src/` file changed, so the existing 1460 Jest cases cover the app unchanged.
- Anything needing CircleCI, Google Cloud or Firebase accounts: this agent can reach none of them, and nothing was
  deployed. Those checks are listed in §5 for the first real runs.

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| Config validation | CircleCI CLI 1.2.0 `config validate` and `config process` | `.circleci/config.yml` |
| Script lint | `bash -n`; shellcheck 0.11.0 (`-x`), also installed and run by `gates` | `scripts/ci/*.sh` |
| Settings reader, prod guard, log scrubber, deploy cleanup | `scripts/ci/test-ci.sh` (46 cases, run by `gates`) | `lib.sh`, `.env.cms-*` |
| Script behavior | The scripts run in Git Bash with real builds, positive and negative cases; a stub `npx` stands in for firebase-tools where a real deploy would be needed | `scripts/ci/*.sh` |
| Prod `main`-only rule | Local clones of this repo (full and `--depth 1`) with `origin` pointing at it | `lib.sh` `require_on_main` |
| Hosting rules | firebase-tools 15.32.1: Hosting emulator (rewrites) and its engine superstatic (headers; research R5), with `smoke.sh` against them | `firebase.json` |
| Keyless auth (offline) | The credential file `deploy.sh` writes, loaded by firebase-tools' google-auth-library 9.15.1 | `deploy.sh` |
| App gates | `npm run verify` at every commit | whole repo |

**Environments**: Windows 11, Git Bash, Node 22.23.2, firebase-tools 15.32.1 and shellcheck 0.11.0 (scratch installs,
not in the repo). CI target: `cimg/node:22.23.3` (Linux).

## 3. Traceability Matrix

There are no Jest cases for this feature (no app behavior; plan, Constitution III). Each criterion maps to the check
that was run, or to the live check in §5 where it can only be shown on CircleCI.

| Story | Acceptance criterion | Verified by | Target file | Status |
| ----- | -------------------- | ----------- | ----------- | ------ |
| US1 | 1. Any branch/PR: `gates` runs `npm ci` + `npm run verify`; a failing gate fails the job | `config process`: `gates` has no branch filter and runs `npm ci`, `npm run verify` (CircleCI's shell is `bash -eo pipefail`). Live: §5 L1 | `.circleci/config.yml` | ✅ config; ⏳ live |
| US1 | 2. `smoke:prod` not run | Config review: no step calls it | `.circleci/config.yml` | ✅ |
| US1 | 3. CI scripts checked; both deploy builds built and checked | `gates`: installs shellcheck 0.11.0 (SHA-256 checked), runs `bash -n` and `shellcheck -x`, `test-ci.sh`, `npm run verify`, then `build.sh test` and `build.sh prod` with their bundle checks. Locally: shellcheck exit 0, `test-ci.sh` 46/46, both builds pass | `.circleci/config.yml`, `scripts/ci/*` | ✅ |
| US2 | 1. `main` + gates green → test settings, deploy to `$FIREBASE_SITE`, message with the SHA | `config process`: `deploy-test` requires `gates`, `branches: only: main`, context `cl-cms-test`. `deploy.sh test` with a stub `npx`: `target:apply hosting app $FIREBASE_SITE --project …`, then `deploy --only hosting:app --project … --non-interactive --message "cl-cms-app <sha> …"`. Live: §5 L2 | `.circleci/config.yml`, `deploy.sh` | ✅ offline; ⏳ live |
| US2 | 2. Smoke: `$APP_URL` (fallback `web.app`) 200 with the new entry, entry 200, deep link 200, missing asset 404 | `smoke.sh` against superstatic serving `dist` with `firebase.json`: passes; first address unreachable: warns, then passes on the fallback; older release live: fails with the serialized-deploys explanation; old `firebase.json` (`**` rewrite, one-year `immutable`): fails on the missing asset's 200 and on both cache headers; a server without the rules: fails | `smoke.sh` | ✅ |
| US2 | 3. Other branches and tags: no `deploy-test` | `config process`: `branches: only: main`, no tag filter | `.circleci/config.yml` | ✅ |
| US2 | 4. Keyless auth; token in a temp dir removed after; never printed | Stub `npx`: temp dir mode 700, files 600, removed on exit, token never printed; credential file is `external_account` with the pool/provider audience, STS URL, impersonation URL, `credential_source.file`. google-auth-library 9.15.1 loads it as an `IdentityPoolClient` and sends the token to STS (400 `invalid_target` for the fake pool). Real firebase-tools with a fake token: "Failed to authenticate" | `deploy.sh` | ✅ offline; ⏳ live exchange |
| US3 | 1. Tag `vX.Y.Z`: gates → `hold-prod` → `deploy-prod` (`cl-cms-prod`) | `config process`: tag filter on `gates`; `hold-prod` `type: approval` requires `gates`; `deploy-prod` requires `hold-prod`, context `cl-cms-prod`; both ignore all branches. Live: §5 L4 | `.circleci/config.yml` | ✅ config; ⏳ live |
| US3 | 2. Prod settings say mock → fails before building | `build.sh prod` with `.env.cms-prod` set to `export VITE_API_MODE = mock`: "error: .env.cms-prod sets VITE_API_MODE='mock'; prod only takes http builds", no build. `test-ci.sh`: mock, `KEY = mock`, `export`, a later repeated `mock`, `mock # http` all refused; http passes | `lib.sh`, `build.sh` | ✅ |
| US3 | 3. Prod bundle not `http` → fails before deploying | A bundle built with `VITE_API_MODE=mock` in the shell and `--mode cms-prod`: `check_bundle prod` and `deploy.sh prod` refuse it before any firebase command | `lib.sh`, `deploy.sh` | ✅ |
| US3 | 4. Non-matching tags: no prod job | Tag regex `/^v\d+\.\d+\.\d+$/` (CircleCI matches the whole tag). Live: §5 L5 | `.circleci/config.yml` | ✅ config |
| US3 | 5. `main` without a tag: no prod job | `branches: ignore: /.*/` on `hold-prod`/`deploy-prod` | `.circleci/config.yml` | ✅ |
| US3 | 6. Tag on a commit not on `origin/main` → fails before deploying | Clone of this repo: HEAD at this branch's tip → "commit … (tag v9.9.9) is not on main …", exit 1, before credentials; HEAD at `origin/main` → "is on origin/main", deploy proceeds (stub); a `--depth 1` clone is unshallowed, then judged the same way; `deploy.sh test` skips the rule | `lib.sh`, `deploy.sh` | ✅ |
| US3 | 7. Deploys to one site never overlap | `serial-group: << pipeline.project.slug >>/deploy-test` and `…/deploy-prod`; `config process` compiles them into serial groups. Live: §5 L7 | `.circleci/config.yml` | ✅ config; ⏳ live |
| US4 | 1. Path outside `/assets/` without a file → 200 `index.html` | superstatic and emulator: `/languages`, `/assets` (no slash), `/assetsx/y`, `/a/assets/b.js` → 200 `index.html` | `firebase.json` | ✅ |
| US4 | 2. `index.html`, `prefetch.json`, deep links: `no-cache` | superstatic: `/`, `/languages` → `no-cache`; `smoke.sh` checks `/` live | `firebase.json` | ✅; ⏳ live |
| US4 | 3. `/assets/**`: `public, max-age=600` | superstatic: an asset → `public, max-age=600`; `smoke.sh` requires a max-age ≤ 600 and no `immutable`, live on every deploy | `firebase.json`, `smoke.sh` | ✅; ⏳ live |
| US4 | 4. Security headers; no CSP | superstatic: nosniff, Referrer-Policy, X-Frame-Options, Permissions-Policy present; no CSP in `firebase.json` | `firebase.json` | ✅ |
| US4 | 5. Missing `/assets/` file → 404, never HTML 200; not cached beyond the asset lifetime | superstatic: `/assets/__missing.js` → 404 (with `public, max-age=600`, which shows a request-path rule does attach to 404s there); `smoke.sh` requires 404 and a max-age ≤ 600, live on every deploy | `firebase.json`, `smoke.sh` | ✅; ⏳ live |
| US5 | 1. Settings committed; local overrides can't change a deploy build | Settings read with Vite's `loadEnv` from a copy of the committed file, shell `VITE_*` ignored (`test-ci.sh`), both keys required, `$` expansions in them refused (5 `test-ci.sh` cases); `.env.local` (http locally) doesn't change `build.sh test`; a `.env.cms-prod.local` stops the build | `.env.cms-*`, `lib.sh`, `build.sh` | ✅ |
| US5 | 2. `docs/deploy.md` and `env.README.md` | Review: pipeline, serial deploys, scripts, hosting rules and the 10-minute trade-off, context variables (with `SOURCE_AR_REPO` API-only), who can approve, deployer grants, release (main only), rollback through the pipeline only, artifacts, errors | docs | ✅ |
| US5 | 3. `npm run dev`, `npm test`, `npm run verify` unchanged | `npm run verify` passes at every commit; `CI=true` only changes Jest's worker count | `jest.config.js` | ✅ |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Custom domain not connected | `smoke.sh` with `APP_URL=http://127.0.0.1:1`: warning, then the fallback passes | ✅ |
| Missing context variables | `deploy.sh test` with none set: one error naming all seven | ✅ |
| No `CIRCLE_OIDC_TOKEN` | `deploy.sh test`: "CIRCLE_OIDC_TOKEN is not set: the job must use a context …" | ✅ |
| Unknown environment | `build.sh staging`, `deploy.sh qa`: "unknown environment …" | ✅ |
| `.env.cms-prod.local` present | `build.sh prod`: refuses | ✅ |
| Settings spellings (`KEY = v`, `export`, quotes, comments, repeated key, CRLF, leading spaces) | `test-ci.sh`: read exactly as Vite reads them | ✅ |
| A key missing from the settings file | `test-ci.sh`: "must set VITE_API_MODE" / "must set VITE_API_BASE_URL" | ✅ |
| Bundle shape changed | `check_bundle prod` on a bundle without inlined settings: "could not read one VITE_API_MODE value …", exit 1 | ✅ |
| Every address unreachable | `smoke.sh`: fails after the retries | ✅ |
| Shallow checkout for the `main` rule | `--depth 1` clone: unshallowed, then judged | ✅ |
| Failed deploy with tokens in `firebase-debug.log` | Stub `npx` writing the OIDC token, `Bearer ya29…`, `"access_token"`, `"id_token"` (a JWT), `subject_token=…`: the kept `ci-artifacts/firebase-debug.log` has none of them (0 matches), the original is removed; a successful run leaves neither file | ✅ |
| Token-ish field names (QA N2) | `test-ci.sh` scrub cases: `accessToken`, `idToken`, `refreshToken`, `token`, `subjectToken`/`subject_token` (form), `client_secret`, `CLIENT_SECRET`, `AccessToken`, `x-goog-iam-authorization-token`, `password`, `access_token`, `Bearer`, `ya29.` all redacted, an ordinary line unchanged; 10 of the 14 fail with the round-1 rule | ✅ |
| Cleanup when scrubbing fails (QA N3) | `test-ci.sh` cleanup cases: failed deploy keeps a scrubbed log; success keeps nothing; artifact path pre-created as a directory, and `node` failing: no token, no credentials, no original or unscrubbed log left. A mutation that skips the first removals fails all four | ✅ |
| Expansions in the settings (QA N4) | `test-ci.sh`: `${VAR}`, `$VAR`, `export … = ${…}`, a later `$X` override refused; `$` in another key accepted | ✅ |

## 5. Live checks for the first CircleCI runs (not possible here)

- [ ] L1: a PR branch runs `gates` only; a deliberately failing test fails it; the shellcheck install step works on
      `cimg/node:22.23.3` (it needs `curl`, `xz` and `sudo`, all expected in that image).
- [ ] L2: the first merge to `main` runs `deploy-test`: the token exchange and impersonation succeed (firebase-tools
      with an `external_account` credential file has not been run against real Google Cloud), the release appears in
      the Firebase console with the SHA in its message, and the smoke test passes.
- [ ] L3: on the live site, `/assets/<entry>` carries `public, max-age=600`, `/` carries `no-cache`, and
      `/assets/__smoke-missing-<sha>.js` answers 404 (all checked by `smoke.sh`). Also look at the 404's
      `Cache-Control` by hand: it tells which reading of the headers docs production follows (research R5).
- [ ] L4 (phase C): a `v0.x.y` tag on a `main` commit stops at `hold-prod`; approval by a security-group member runs
      `deploy-prod`; an approval by someone outside the group makes `deploy-prod` fail without running.
- [ ] L5: a tag like `v0.1` or `v0.1.0-rc1` starts no job (no job's tag filter matches it).
- [ ] L6: the deployed mock site works in a browser (sign-in role picker, Languages, a game preview in the
      `mock-preview.html` iframe).
- [ ] L7: two merges to `main` in quick succession: the second `deploy-test` waits for the first.
- [ ] L8: a failed deploy shows `firebase-debug.log` under the job's **Artifacts**, with tokens redacted.

## 6. Results

### Latest `npm run verify` (branch tip)

| Gate | Result | Notes |
| ---- | ------ | ----- |
| lint | ✅ | oxlint, 0 errors |
| typecheck | ✅ | `tsc -b` |
| test | ✅ 1460/1460 | 90 suites; also 1460/1460 with `CI=true` (2 workers), 65 s |
| build | ✅ | |
| size | ✅ 134.47 kB | budget 150 kB; chunk graph sound (47 chunks) |

Also at the tip: `circleci config validate` → valid (CLI 1.2.0); `shellcheck -x scripts/ci/*.sh` (0.11.0) → exit 0;
`bash -n` on all five scripts passes; `bash scripts/ci/test-ci.sh` → 46 cases, 0 failed.

### Coverage (`npm run test:coverage`)

No source file changed; the totals are the existing suite's.

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| All files | 94.8% | 86.79% | 96.53% | 96.81% |

## 7. Known Gaps & Risks

- **Live auth is untested.** firebase-tools 15.32.1 reads `GOOGLE_APPLICATION_CREDENTIALS` through google-auth-library
  9.15.1, which supports external accounts, and its `autoAuth` tolerates the missing account email, but the first
  `deploy-test` is the first real proof (§5 L2).
- **`firebase.projects.get`**: firebase-tools checks and uses it. `roles/firebasehosting.admin` is expected to include
  it; if not, add `roles/firebase.viewer` (docs/deploy.md §3).
- **Headers on 404s in production** are undocumented. The configuration is safe either way (research R5): a missing
  asset is a 404 cached at most 10 minutes. The cost is that hashed assets are revalidated after 10 minutes instead of
  cached for a year.
- **The negated rewrite glob** (`!/assets/**`) is documented by Firebase and verified in superstatic; the smoke test
  checks it live (a deep link must still answer 200, a missing asset 404).
- **Windows emulator**: it applies no header rules on Windows (superstatic's path handling); documented, Linux and
  production unaffected.
- **No CSP**: a later, separate spec (TL decision).
- **The scrubbed debug log** removes known token shapes and any field named like a token, secret or password; a token
  in an unknown shape under an unrelated name would survive. The OIDC token is removed literally. Over-redaction (for
  example `token_url`) is accepted.

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | cms-app-dev agent | 2026-10-07 | Ready for re-QA (round 2 fixes) |
| QA | | | |
| Reviewer | | | |
