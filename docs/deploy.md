# Deploying cl-cms-app

> **Moving to GitHub Actions (spec 011).** Section 0 describes the GitHub Actions pipeline. The CircleCI pipeline
> (sections 1–6) stays until the first green GitHub deploy, then a later task retires it.

The CMS web app is a static single-page app on **Firebase Hosting**. CircleCI checks every change, deploys `main` to
the test site, and deploys a tagged release to the prod site after a manual approval. Google Cloud access is keyless:
no service-account key, no Firebase token, and no secret in CircleCI or in this repo.

Spec and design notes: [specs/006-circleci](../specs/006-circleci/spec.md) (decisions in
[research.md](../specs/006-circleci/research.md)). Infrastructure setup: `ai-workspaces/cms.md` §3 and §7.

| | Test | Prod (phase C) |
| --- | --- | --- |
| Address | `https://cms-test.curiouslearning.net` | `https://cms-next.curiouslearning.net` (later `cms`) |
| GCP / Firebase project | `cl-cms-test` | `crparent-cms` |
| Hosting site (`FIREBASE_SITE`) | `cl-cms-test` (the project's default site) | `cl-cms-prod` (an additional site) |
| Deployed from | every merge to `main` | a `vX.Y.Z` tag, after approval |
| CircleCI context | `cl-cms-test` (all org members) | `cl-cms-prod` (restricted security group) |
| Build settings | [.env.cms-test](../.env.cms-test): http, same origin (empty `VITE_API_BASE_URL`; `/api/**` → Cloud Run `cl-cms-api` through the Hosting rewrite in `firebase.json`) | [.env.cms-prod](../.env.cms-prod): http only |

## 0. GitHub Actions (spec 011)

Workflows: [.github/workflows](../.github/workflows). Shell: [scripts/ci](../scripts/ci), self-tested by
`scripts/ci/test-ci.sh`. Design: [specs/011-github-actions](../specs/011-github-actions/spec.md) (decisions in
[research.md](../specs/011-github-actions/research.md)); GitHub settings to make:
[contracts/github-settings.md](../specs/011-github-actions/contracts/github-settings.md); what infra must provide:
[contracts/infra-contract.md](../specs/011-github-actions/contracts/infra-contract.md).

| Environment | Trigger | Gate | What is deployed |
|---|---|---|---|
| (none) | every PR into `develop` or `main` | required checks `verify`, `ci-scripts`, `workflows` | nothing |
| `development` | push to `develop` | CI green, repository variable `DEVELOPMENT_DEPLOY_ENABLED=true` (else skipped) | a build of that commit with `.env.cms-development` |
| `test` | a release is created (the release PR is merged): `release.yml` starts **Deploy release** on the tag | `check` + the `test` environment's reviewer; `v*` tags only | the release's bundle, attached to the GitHub Release |
| `production` | **by hand**: Deploy release on the tag, environment `production`, the version typed again | `check` (also: the newest `test` deployment of that commit succeeded) + `production` reviewers (no self-review); `v*` tags only | the bundle `BUNDLES` names for prod; never rebuilt |

Every deploy: keyless login (`google-github-actions/auth`, GitHub OIDC → Workload Identity Federation → the
environment's deployer), `hosting-release.sh before`, `deploy.sh`, `hosting-release.sh after`, `smoke.sh`, and on any
failure `hosting-release.sh rollback` (the previous Hosting release is made live again if this deploy is still the live
one). One deploy per environment at a time; an in-progress deploy is never cancelled. Each deploy is a GitHub
deployment with the site URL (repository → Environments).

### Releasing

1. Merge `develop` into `main` through a reviewed PR (merge commit). release-please opens or updates the release PR
   (`chore: release X.Y.Z`): it bumps `package.json`, and the release workflow moves the `[Unreleased]` entries of
   `CHANGELOG.md` under `## [X.Y.Z] - date` on that PR. Check the CHANGELOG section reads well for users.
2. Merge the release PR. That creates the tag `vX.Y.Z`, a GitHub Release with generated notes, the bundle(s) with
   `BUNDLES` and `SHA256SUMS` on the release, a PR merging `main` back into `develop` (merge it), and a **Deploy
   release** run for `test` waiting for its reviewer.
3. Approve the `test` deployment. When it is green, the release is eligible for production.
4. **Promote**: Actions → Deploy release → Run workflow → "Use workflow from": **Tags → vX.Y.Z**; environment
   `production`; version `vX.Y.Z`. A production reviewer (not you) approves.

Versions follow Conventional Commits: `fix` → patch, `feat` → minor, a breaking change (`!` or `BREAKING CHANGE:`)
→ major from `1.0.0` on (below `1.0.0` it bumps the minor: `bump-minor-pre-major`). A footer `Release-As: 1.0.0` in a
commit on `main` sets the next version.

**One bundle or two.** When `.env.cms-test` and `.env.cms-prod` set the same `VITE_API_MODE` and `VITE_API_BASE_URL`
(the same-origin layout), the release has one bundle and production deploys the very file test ran. While they
differ (today `.env.cms-prod` still names `cms-api-next`), the release has one bundle per environment, both built at
release time, and the production log says so (decision D2 in the spec).

### Rolling back

- Automatic: a failed smoke test restores the previous Hosting release in that same job.
- By hand: run Deploy release for the earlier tag (it must still have a successful `test` deployment for production),
  or roll back in the Firebase console (Hosting → Release history).

### Environment variables (Settings → Environments → each environment)

`GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_DEPLOYER_SERVICE_ACCOUNT`, `GOOGLE_PROJECT_ID`, `FIREBASE_SITE`, and optionally
`APP_URL` (custom domain; the smoke test falls back to `https://<site>.web.app`). None is secret. Values: the infra
outputs (contract §4). Each environment's Firebase project needs the Cloud Run service `cl-cms-api` in `us-central1`,
deployed and public, before its first SPA deploy, because of the `/api/**` rewrite (contract §3.1).

### Checking changes locally

```bash
for f in scripts/ci/*.sh; do bash -n "$f"; done && shellcheck -x scripts/ci/*.sh
bash scripts/ci/test-ci.sh          # needs npm ci
actionlint && zizmor --offline .github
```

`scripts/ci/install-ci-tools.sh <dir> shellcheck actionlint zizmor` installs the pinned tools (Linux x86_64).

### Only a real run proves

The OIDC exchange with the new provider and its condition; that environment protection holds the token until
approval; `firebase deploy` with the auth action's credentials file; the Hosting REST rollback (`releases.create` with
`versionName`); release-please's PR, tag and release, and the extra CHANGELOG commit on its branch surviving until the
merge; `gh workflow run` on a tag; `gh release download` from this private repository; the deployment-status check.

## 1. The pipeline

Config: [.circleci/config.yml](../.circleci/config.yml). Shell lives in [scripts/ci](../scripts/ci).

```text
every branch / PR ...... gates
main ................... gates → deploy-test
tag vX.Y.Z ............. gates → hold-prod (approval) → deploy-prod
```

| Job | Runs on | Context | What it does |
| --- | --- | --- | --- |
| `gates` | every branch and PR, and `vX.Y.Z` tags | none | In order: `npm ci`; install shellcheck 0.11.0 (release tarball, SHA-256 checked); `bash -n` and `shellcheck -x` on `scripts/ci/*.sh` (both required); `bash scripts/ci/test-ci.sh` (self-tests of the settings reader, the prod guard, the debug-log scrubber and the deploy cleanup); `npm run verify` (lint, typecheck, test, build, size); then both deploy builds (`build.sh test`, `build.sh prod`) with their bundle checks, so a change that would break a deploy fails on the PR. Not `smoke:prod` (it needs a desktop browser) |
| `deploy-test` | `main` only | `cl-cms-test` | `build.sh test` → `deploy.sh test` → `smoke.sh` |
| `hold-prod` | `vX.Y.Z` tags only | — | `type: approval`: waits for someone to click **Approve** |
| `deploy-prod` | `vX.Y.Z` tags only, after `hold-prod` | `cl-cms-prod` | `build.sh prod` → `deploy.sh prod` → `smoke.sh`, from the tagged commit, which must be on `main` |

- Tags must match `^v\d+\.\d+\.\d+$` exactly: `v1.4.0` deploys; `v1.4`, `v1.4.0-rc1` and `release-1` don't.
- The real prod gate is the **restricted context**, not the approval. Anyone who can see the workflow can click
  **Approve** on `hold-prod`; the jobs after it that use `cl-cms-prod` (here `deploy-prod`) then fail at once, without
  running, unless the person who approved is in that context's security group. Google adds a second check: it only
  trusts tokens that carry the prod context's ID (cms.md §7.7). Until someone tags a release, the prod path never
  runs.
- **Serial deploys**: `deploy-test` and `deploy-prod` each run in a CircleCI serial group
  (`<< pipeline.project.slug >>/deploy-test`, `…/deploy-prod`): two merges in quick succession deploy one after the
  other, in pipeline order, and each smoke test checks its own release.
- Pinned versions: image `cimg/node:22.23.3`; `firebase-tools@15.32.1` (in [scripts/ci/lib.sh](../scripts/ci/lib.sh),
  run with `npx`, not a project dependency). The npm cache is keyed on `package-lock.json`; the `npx` copy of
  firebase-tools is cached on `scripts/ci/lib.sh`.
- **Failed deploys** keep firebase-tools' `firebase-debug.log` as a job artifact (**Artifacts** tab), but only a copy
  with every token removed (the OIDC token, JWT-shaped strings, `ya29.` access tokens, `Bearer` values, and any
  field whose name contains `token`, `secret` or `password`, in any case); if scrubbing fails, nothing is kept (research R10).
- Jest runs with 2 workers when `CI=true` (`jest.config.js`): the Docker executor reports the host's CPU count.

### What each script does

| Script | Purpose |
| --- | --- |
| [build.sh](../scripts/ci/build.sh) `test\|prod` | Clears `VITE_*` shell variables, refuses a `.env.cms-<env>.local` override, refuses a prod settings file that isn't `http`, runs `npm run build -- --mode cms-<env>`, then reads the values baked into the entry script and fails unless they match the committed file (prod: `http` only) |
| [deploy.sh](../scripts/ci/deploy.sh) `test\|prod` | Checks the context variables and `CIRCLE_OIDC_TOKEN`; for prod, fetches `main` and refuses a commit that isn't on it (an ancestor of `origin/main`); re-checks the bundle (a mock build can never be deployed to prod); maps hosting target `app` to `$FIREBASE_SITE`; writes the OIDC token and an external-account credential file to a private temporary directory (removed on exit) and points `GOOGLE_APPLICATION_CREDENTIALS` at it; runs `firebase deploy --only hosting:app --project $GOOGLE_PROJECT_ID --non-interactive --message "cl-cms-app <sha> …"` |
| [smoke.sh](../scripts/ci/smoke.sh) | Checks the live site against the build just deployed: `/` answers 200 with `no-cache` and `nosniff` and references the new entry script; that script answers 200 as JavaScript, cached for at most 10 minutes; `/languages` (a deep link) answers 200 with the same `index.html`; a missing `/assets/` file answers 404. Tries `$APP_URL` and falls back to `https://$FIREBASE_SITE.web.app` (with a warning) while the custom domain isn't connected. Retries 3 times, 10 s apart, for CDN propagation only: deploys are serialized, so another release being live is a real failure |
| [test-ci.sh](../scripts/ci/test-ci.sh) | Self-tests, run by `gates`: settings spellings read as Vite reads them, the prod `http` guard, refused expansions, the debug-log scrubber's redaction, and that the deploy cleanup leaves no token, credentials or unscrubbed log even when scrubbing fails |

### Hosting configuration

[firebase.json](../firebase.json) serves `dist` through the hosting target `app`, so one file serves both the test
project's default site and the prod project's additional site (`firebase target:apply hosting app $FIREBASE_SITE` runs
in CI; `.firebaserc` isn't committed).

- Every path **outside `/assets/`** without a file falls back to `/index.html` (client-side routes). A missing file
  under `/assets/` answers 404 (Hosting's 404 page), never `index.html` with 200: a browser that asked an older or
  newer release for a chunk gets a clear failure, and the app's error screen offers **Reload page**.
- `index.html`, `prefetch.json`, deep links and the other unhashed files: `Cache-Control: no-cache` (revalidated on
  every load, so a new release is picked up at once).
- Hashed files under `/assets/`: `public, max-age=600` (10 minutes; then a cheap `304` revalidation). Not a year and
  not `immutable`, on purpose: Hosting matches header rules on the request path, so the same rule can attach to a 404
  for a missing asset, and a browser would keep that 404. A rollback brings back exactly the old file names, so a
  year-long 404 would break the rolled-back release for that browser. Ten minutes bounds that (the same time Hosting's
  CDN keeps a 404). The `404.html` rule (`no-cache`) covers the case where Hosting applies that rule to 404s instead.
  Details and evidence: research R5.
- Everywhere: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `X-Frame-Options: SAMEORIGIN` (the mock build frames its own `mock-preview.html`), and a `Permissions-Policy` that
  turns off camera, microphone, geolocation, payment and USB. HSTS is left to Firebase Hosting, which serves HTTPS only. There is no
  Content-Security-Policy yet: MUI injects styles at run time, so one needs testing in a browser against both builds
  (research R5).

## 2. CircleCI context variables

Both contexts hold the same names (cms.md §7.8.4, §7.12). All are non-secret. The API's pipeline uses the same contexts,
so some variables are only for it.

| Variable | Used by this repo | Example (test) |
| --- | --- | --- |
| `GOOGLE_PROJECT_ID` | yes: `--project` for every firebase command | `cl-cms-test` |
| `GOOGLE_PROJECT_NUMBER` | yes: Workload Identity pool path | `123456789012` |
| `OIDC_WIP_ID` | yes: pool ID | `circleci` |
| `OIDC_WIP_PROVIDER_ID` | yes: provider ID | `circleci` |
| `OIDC_SERVICE_ACCOUNT_EMAIL` | yes: the deployer account impersonated | `cl-cms-deployer@cl-cms-test.iam.gserviceaccount.com` |
| `FIREBASE_SITE` | yes: hosting site, and the smoke test's fallback address | `cl-cms-test` |
| `APP_URL` | yes: the smoke test's address | `https://cms-test.curiouslearning.net` |
| `GOOGLE_COMPUTE_REGION`, `AR_REPO`, `SOURCE_AR_REPO`, `CLOUD_RUN_SERVICE`, `RUNTIME_SERVICE_ACCOUNT`, `API_URL` | no: API pipeline only (`SOURCE_AR_REPO` is used only by its prod jobs) | |

From CircleCI itself: `CIRCLE_OIDC_TOKEN` (issued only to jobs that use a context; its audience is the CircleCI
organization ID), `CIRCLE_SHA1`, `CIRCLE_TAG`, `CIRCLE_BUILD_NUM`.

The build settings (`VITE_API_MODE`, `VITE_API_BASE_URL`) are **not** context variables: they are committed in
`.env.cms-test` / `.env.cms-prod` ([env.README.md](../env.README.md) §3). Don't add `VITE_*` variables to a context;
the build script clears them anyway.

## 3. Google Cloud: what the deployer needs

How the login works: the job's `CIRCLE_OIDC_TOKEN` → Security Token Service, through the Workload Identity provider
`projects/$GOOGLE_PROJECT_NUMBER/locations/global/workloadIdentityPools/$OIDC_WIP_ID/providers/$OIDC_WIP_PROVIDER_ID`
→ a short-lived token for `$OIDC_SERVICE_ACCOUNT_EMAIL` (impersonation). firebase-tools picks this up from
`GOOGLE_APPLICATION_CREDENTIALS`.

In each project (test, and prod in phase C):

| Grant | On | Why |
| --- | --- | --- |
| `roles/firebasehosting.admin` to the deployer | the project | Create versions, upload files, release to the site (cms.md §7.6). firebase-tools also needs `firebase.projects.get` to look up the project; Firebase's product admin roles normally include it, but this hasn't been tested live. If a deploy reports it missing, add `roles/firebase.viewer` |
| `roles/iam.workloadIdentityUser` to `principalSet://…/attribute.project_id/<SPA CircleCI project ID>` | the deployer service account | Lets this repo's CircleCI jobs impersonate the deployer (cms.md §7.7) |
| `roles/serviceusage.serviceUsageConsumer` to the deployer | the project | Granted in cms.md §7.6. This pipeline doesn't strictly need it (firebase-tools sends no quota-project header unless `GOOGLE_CLOUD_QUOTA_PROJECT` is set), but it is harmless and the API pipeline may |

APIs that must be enabled: `firebase.googleapis.com`, `firebasehosting.googleapis.com`, `sts.googleapis.com`,
`iamcredentials.googleapis.com` (cms.md §7.5.2). `cloudresourcemanager.googleapis.com` is used by firebase-tools'
permission pre-check; if it is off, the check is skipped with a debug message and the deploy goes on.

Not needed: a service-account key, a Firebase CI token, `roles/serviceusage.apiKeysViewer` and `roles/run.viewer`
(used by `firebase init hosting:github` setups for preview channels and Cloud Run rewrites, which this config doesn't
have), or permission to create sites (the site must exist; a non-interactive deploy won't create one).

## 4. Outside the repo (once)

Covered step by step in cms.md §7: the CircleCI project and contexts (§7.4), the test project and APIs (§7.5), the
deployer account and roles (§7.6), the Workload Identity pool and provider (§7.7), the Firebase project, Hosting site
and custom domain (§7.8.2), the context variables (§7.8.4), and the prod equivalents (§7.12). Also worth doing:

- **GitHub branch protection** on `main`: require the `ci/circleci: gates` status check before merging, so nothing
  reaches `deploy-test` without passing the gates on its PR.
- **Prod site**: `cl-cms-prod` must exist in `crparent-cms` (Hosting → **Add another site**) before the first
  `deploy-prod`, with the custom domain `cms-next.curiouslearning.net` (DNS only in Cloudflare).

## 5. Releasing to prod

1. Make sure the commit is on `main`, `deploy-test` passed for it, and it was checked on the test site. `deploy-prod`
   refuses a tagged commit that isn't on `main`, so a hotfix also goes through a PR to `main` first.
2. Record the release: move `## [Unreleased]` in `CHANGELOG.md` to `## [x.y.z] - YYYY-MM-DD`, set `version` in
   `package.json` to `x.y.z` (constitution, Delivery Artifacts), and merge that to `main`.
3. Tag that commit and push the tag:
   ```bash
   git checkout main && git pull
   git tag -a v1.4.0 -m "cl-cms-app 1.4.0"
   git push origin v1.4.0
   ```
4. In CircleCI, the tag's pipeline runs `gates`, then stops at `hold-prod`. Someone in the `cl-cms-prod` security group
   opens the workflow and clicks **Approve**. (Anyone can click it, but if the approver isn't in the group,
   `deploy-prod` fails without running; ask someone in the group to choose **Rerun workflow from start** and approve.)
5. `deploy-prod` rebuilds that commit with `.env.cms-prod`, deploys to `cl-cms-prod`, and smoke-tests
   `https://cms-next.curiouslearning.net`.

**Rolling back** goes through the pipeline only, so every live release is one the pipeline built, checked and
smoke-tested:

- **Prod**: in CircleCI, open the earlier tag's pipeline and choose **Rerun workflow from start**. It rebuilds that tag
  with the prod settings and redeploys it after a new approval (the tag is already on `main`, so the `main` check
  passes).
- **Test**: revert the change on `main` (`git revert`, PR, merge); `deploy-test` deploys the result.

Don't use **Roll back** in the Firebase console's release history: it skips the build checks and the smoke test,
isn't recorded in git, and the next pipeline deploy silently replaces it. Browsers that met a 404 for a missing chunk
during the bad release recover within 10 minutes, or at once with a hard reload (research R5).

## 6. Common changes and troubleshooting

- **The test site uses the real API, same origin** (spec 010, T020): `firebase.json` rewrites `/api/**` to the Cloud
  Run service `cl-cms-api` in `us-central1`, so deploying Hosting needs that service to exist, and the deployer needs
  `run.services.get` on it. `.env.cms-test` sets an empty `VITE_API_BASE_URL`, which `check_settings` must accept
  (runbook F5). See [env.README.md](../env.README.md) §3.
- **Upgrade firebase-tools**: change `FIREBASE_TOOLS_VERSION` in `scripts/ci/lib.sh` (the cache key follows).
- **Try a deploy build locally**: `bash scripts/ci/build.sh test` (or `prod`), then `npm run preview -- --mode cms-test`.
  `vite preview` doesn't apply `firebase.json`, so to check the hosting rules locally use the Firebase emulator
  (`npx firebase-tools@15.32.1 target:apply hosting app demo-cms --project demo-cms`, then `npx
  firebase-tools@15.32.1 emulators:start --only hosting --project demo-cms`) and
  `APP_URL=http://127.0.0.1:5000 bash scripts/ci/smoke.sh`. On Windows the emulator serves the rewrites but not the
  header rules (research R5); Linux and Firebase itself are fine.

| Error in the job log | Meaning |
| --- | --- |
| `missing required environment variable(s): …` | A context variable is empty or the job isn't using the context |
| `CIRCLE_OIDC_TOKEN is not set` | The job has no context, so CircleCI issued no OIDC token |
| `… prod only takes http builds` | `.env.cms-prod` (or the built bundle) says mock: fix the file; nothing was deployed |
| `commit … is not on main; prod only deploys commits on main` | The tag points at a commit that was never merged to `main`. Merge it, then tag a commit on `main` (delete the wrong tag) |
| `could not read one VITE_API_MODE value …` | The bundle's shape changed (for example `main.tsx` no longer passes `import.meta.env` whole); update `baked_setting` in `scripts/ci/lib.sh` |
| `Failed to authenticate, have you run firebase login?` | The token exchange failed: check the pool/provider IDs and project number, the provider's attribute condition (CircleCI project and context IDs), and the `workloadIdentityUser` binding |
| `HTTP Error: 403 … firebasehosting` | The deployer lacks `roles/firebasehosting.admin` in that project |
| `Unable to deploy to Hosting as there is no Hosting site` | Hosting isn't set up in that project, or `FIREBASE_SITE` names a site that doesn't exist |
| `smoke test failed … another release is live` | The site serves a different `index.html` than the one just built. Deploys are serialized, so the release didn't take effect or someone deployed outside the pipeline (console or CLI); check the site's release history in the Firebase console |
| `WARNING: … not answering 200 (custom domain not connected yet?)` | `APP_URL` didn't answer; the deploy was checked on `*.web.app` instead. Finish the custom domain (cms.md §7.8.2) |

## 7. The web image (test VM, spec 012)

On the test VM (`cl-cms-test`, one Compute Engine VM with Docker Compose) the CMS runs as containers: an edge Caddy
(TLS for the `sslip.io` host; `/api/*` → the API container; everything else → this **web** container), the API and
Postgres. Firebase Hosting isn't used there, and `firebase.json` stays as it is for Hosting.
Spec: [specs/012-web-image](../specs/012-web-image/spec.md).

### What the image is

| | |
| --- | --- |
| Files | [Dockerfile](../Dockerfile), [.dockerignore](../.dockerignore) (an allowlist), [docker/web/Caddyfile](../docker/web/Caddyfile) |
| Build stage | `node:22.23.3-alpine` (CI's Node), pinned by digest: `npm ci`, then `npm run build -- --mode "$BUILD_MODE"` |
| Build argument | `BUILD_MODE`, default `cms-test`: reads `.env.cms-test` (`VITE_API_MODE=http`, empty `VITE_API_BASE_URL`: the app calls `/api/...` on its own origin) |
| Runtime | `caddy:2.11.7-alpine`, pinned by digest; UID `10001` (non-root); **HTTP on :8080**; site in `/srv` |
| Runtime settings | none, and no secrets: the API sends the Firebase settings (spec 010) |
| State | none: admin API off, no saved config, no automatic HTTPS; Caddy's config and data dirs are `/tmp`, so `--read-only` with a tmpfs on `/tmp` works |
| Health | `GET /healthz` → `200 ok`; the image's `HEALTHCHECK` calls it with busybox `wget` |
| Shutdown | On SIGTERM, open requests get at most 5 s (`grace_period 5s`), well within a 10 s stop timeout |
| Capabilities | None needed. The base image's file capability on `/usr/bin/caddy` (`cap_net_bind_service`) is removed (`setcap -r`), so the container also starts with `cap_drop: [ALL]` |

Inherited from the `caddy` base image and **not used** here (harmless, listed so it doesn't surprise anyone):
- `EXPOSE 80 443 2019`: metadata only. The server listens on 8080 alone (no TLS, admin API off); publish `8080` only.

How it serves, mirroring `firebase.json`:

| Request | Answer |
| --- | --- |
| `/`, any app route (`/languages`, `/apps/x/contents/y/`, with or without a trailing slash) | `200` with `index.html`, `Cache-Control: no-cache` |
| An existing `/assets/*` file (content-hashed) | `200`, `Cache-Control: public, max-age=31536000, immutable` |
| A missing `/assets/*` file | `404`, `no-store`: never `index.html`, never cached as immutable |
| Other site files (`/favicon.svg`, `/prefetch.json`) | `200`, `no-cache` |
| `/api`, `/api/*` | `404 Not found`, `no-store`. The edge must send these to the API; this container never serves them |
| `/healthz` | `200 ok`, `no-store` |
| Every answer, errors included | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`; no `Server` header; gzip or zstd when asked |

Not mirrored: Hosting's trailing-slash redirect (the app accepts both forms).

### What the edge must do

- Terminate TLS for the public host, and set HSTS there if wanted.
- Route `/api/*` (and `/api`) to the API container, and everything else to `web:8080` over plain HTTP.
- Pass the `Host` through. The web container doesn't care about it; the API builds its public links from its own
  settings.
- The API's session cookie works as-is on the one origin. It is first-party, so its name doesn't matter here (the
  `__session` name is a Firebase Hosting requirement only).

### Build and run

```bash
docker build -t cl-cms-web .                                   # cms-test settings (http, same origin)
docker build --build-arg BUILD_MODE=cms-prod -t cl-cms-web:prod .
docker run -d --rm --name cl-cms-web --read-only --tmpfs /tmp --cap-drop ALL -p 127.0.0.1:5714:8080 cl-cms-web
```

The container always listens on 8080; the host port is your choice. The examples use `5714`, from the local CMS block
(5710–5719), because 8080 on the host is often taken.

Alone, without the edge, the app loads but its `/api` calls get the container's 404, so sign-in shows the "can't
check your session" screen. That's expected.

### Checks against the real image

The gates only check the config text (`src/app/webImage.spec.ts`). These run the real image. Last run 2026-10-22 on
Docker 29.9.2 (WSL): both build modes built; the hardened run (read-only, tmpfs `/tmp`, `--cap-drop ALL`) reached
`healthy` as UID 10001; `check-server.mjs` passed 25/25; `caddy validate` and `caddy fmt --diff` were clean. hadolint
(step 1) wasn't part of that run. Results: [test-plan.md](../specs/012-web-image/test-plan.md).

```bash
# 1. Lint the Dockerfile (hadolint v2.15.1, pinned)
docker run --rm -i hadolint/hadolint:v2.15.1@sha256:32dac94127fd60b7b7e3fbfc65e1383b9b5e25c9bfd7b8536de7a539fe68a12d < Dockerfile

# 2. Validate and format-check the Caddyfile with the image's own Caddy
docker run --rm -v "$PWD/docker/web/Caddyfile:/etc/caddy/Caddyfile:ro" \
  caddy:2.11.7-alpine@sha256:d8542f48d34a9cf4e4c11a478865229840e87e4c96ea3f439101f31a5d35f75f \
  sh -c 'caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile && caddy fmt --diff /etc/caddy/Caddyfile'

# 3. Build, start read-only and wait for the health check
docker build -t cl-cms-web .
docker run -d --rm --name cl-cms-web --read-only --tmpfs /tmp --cap-drop ALL -p 127.0.0.1:5714:8080 cl-cms-web
until [ "$(docker inspect -f '{{.State.Health.Status}}' cl-cms-web)" = healthy ]; do sleep 1; done
docker exec cl-cms-web id -u                                   # expect 10001

# 4. The behaviour check: every row of the table above (25 checks)
node scripts/web-image/check-server.mjs --url http://127.0.0.1:5714
#    (no Node on the host? run it in the container's network instead:)
# docker run --rm --network container:cl-cms-web -v "$PWD/scripts:/scripts:ro" node:22-bookworm-slim \
#   node /scripts/web-image/check-server.mjs --url http://127.0.0.1:8080

# 5. Spot checks by hand, then stop the container
curl -sI http://127.0.0.1:5714/languages | grep -i -E '^(HTTP|cache-control|x-frame-options)'   # 200, no-cache, SAMEORIGIN
curl -sI http://127.0.0.1:5714/assets/nope.js | head -1                                         # 404
curl -s  -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5714/api/me                          # 404
curl -s  http://127.0.0.1:5714/healthz                                                          # ok
docker stop cl-cms-web
```
