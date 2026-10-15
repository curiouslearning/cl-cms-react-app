# Research: CircleCI Pipeline and Firebase Hosting Deploys

## R1. Where the per-environment build settings live

Vite bakes `VITE_*` values in at build time and loads `.env.[mode]` for `vite build --mode <mode>`.
**Decision**: two committed Vite mode files, `.env.cms-test` and `.env.cms-prod`, built with
`npm run build -- --mode cms-test|cms-prod`.

- Checked: with `--mode cms-test`, the mode file's values win over a local `.env.local` (Vite's order is
  `.env.[mode].local` > `.env.[mode]` > `.env.local` > `.env`), and both files set both keys, so `.env.local` can't
  change them. An environment variable set in the shell still wins over every file, so the build script unsets every
  `VITE_*` variable first, and refuses to build when a `.env.cms-*.local` file exists.
- The mode names avoid `test`, `development` and `production`. Jest never loads `.env` files, `npm run dev` stays in
  `development`, and `npm run build`/`npm run size` stay in `production` (no `.env.production` exists), so nothing
  outside the deploy builds changes.
- `vite build` with a custom mode still sets `NODE_ENV=production`: the bundle has `DEV:false`, `PROD:true` (checked),
  so `window.cmsMock` stays off in the deployed mock build (`main.tsx`).
- Alternatives: CircleCI context variables (rejected by the contract: not reviewable in the repo); a shell file the
  script sources (works, but duplicates what Vite already does and lets the shell environment leak in).

## R2. Guaranteeing that a mock build never reaches prod

`apiMode()` treats anything but `http` as mock, so a missing or mistyped value silently builds a mock CMS.
**Decision**, two layers that fail closed:

1. `scripts/ci/build.sh prod` reads `.env.cms-prod` and stops before building unless `VITE_API_MODE=http`.
   **Revised (QA round 1, D3)**: a `grep` of the file misread spellings Vite accepts (`VITE_API_MODE = mock`,
   `export VITE_API_MODE=mock`, `VITE_API_MODE=http # comment`, a repeated key). The value is now read with Vite's own
   `loadEnv(mode, dir, 'VITE_')` from a temporary directory that holds only a copy of the committed file, with every
   `VITE_*` shell variable removed first (`loadEnv` would otherwise prefer it). Both keys must be set in the file, so
   a local `.env.local` can't supply one. Since `build.sh` also clears the shell variables and refuses
   `.env.cms-<env>.local`, the pre-build check reads exactly what the build bakes in. `scripts/ci/test-ci.sh`
   (run by `gates`) covers the spellings.
2. After every deploy build, and again in `scripts/ci/deploy.sh` just before `firebase deploy`, the entry chunk is read
   and the baked-in `VITE_API_MODE` and `VITE_API_BASE_URL` must equal the committed values (prod: mode `http`).
   `main.tsx` passes `import.meta.env` whole, so Vite inlines it as an object literal
   (`VITE_API_BASE_URL:` `` `https://…` ``, `VITE_API_MODE:` `` `http` ``; checked). If the bundle's shape changes and
   the values can't be found, the check fails and says so; `gates` runs the same check on every PR, so such a change
   breaks the PR, not a release.

## R3. firebase-tools: version and how it is run

**Decision**: `firebase-tools@15.32.1` (latest on 2026-10-07; engines `node >=20`), run with
`npx --yes firebase-tools@15.32.1`, version pinned in `scripts/ci/lib.sh`. It is not added to `package.json`.

- Constitution IX: it is a CI deploy tool, not used to build, test or run the app; adding it to `devDependencies`
  would add ~670 packages to every `npm ci` (gates included) for two deploy jobs. Running it at an exact version via
  `npx` keeps it pinned and reviewable in one place.
- Keyless auth: with no `firebase login` and no `FIREBASE_TOKEN`, `requireAuth` calls `autoAuth`, which builds a
  `GoogleAuth` client from `GOOGLE_APPLICATION_CREDENTIALS` (google-auth-library 9.15.1, which supports
  `external_account` files) and calls `getAccessToken()`. Reading the account email (`getCredentials()`) may fail for
  an external account; the code catches that and goes on (read in `lib/requireAuth.js` of 15.32.1). Not tested live.
- `target:apply` needs no credentials (it only writes `.firebaserc`), so it runs before the auth step.
- What `firebase deploy --only hosting:app` checks and calls: `testIamPermissions` for `firebase.projects.get` and
  `firebasehosting.sites.update` (a failed check call is only logged), `projects.get` on the Firebase Management API
  (default site lookup), then the Hosting API (versions, files, releases). It does not call Service Usage to enable
  APIs, and it sends `x-goog-user-project` only when `GOOGLE_CLOUD_QUOTA_PROJECT` is set (it isn't).

## R4. Keyless auth: writing the credential file

The contract asks for an external-account credential file (`gcloud iam workload-identity-pools create-cred-config …
--credential-source-file=…`, "or equivalent"). **Decision**: `scripts/ci/deploy.sh` writes the same JSON that command
emits, with Node, so the SPA's deploy jobs need neither the Google Cloud CLI nor the `circleci/gcp-cli` orb:

```json
{
  "type": "external_account",
  "audience": "//iam.googleapis.com/projects/$GOOGLE_PROJECT_NUMBER/locations/global/workloadIdentityPools/$OIDC_WIP_ID/providers/$OIDC_WIP_PROVIDER_ID",
  "subject_token_type": "urn:ietf:params:oauth:token-type:jwt",
  "token_url": "https://sts.googleapis.com/v1/token",
  "service_account_impersonation_url": "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/$OIDC_SERVICE_ACCOUNT_EMAIL:generateAccessToken",
  "credential_source": { "file": "<tmp>/oidc-token" }
}
```

- The token file holds `$CIRCLE_OIDC_TOKEN` (audience = the CircleCI org ID, which the provider allows, cms.md §7.7).
  Both files are in a `mktemp -d` directory (mode 700, files 600) removed by an `EXIT` trap; nothing is echoed and
  `set -x` is never used.
- Checked offline: the pinned firebase-tools' google-auth-library loads this file as an external-account client and
  sends the token to `sts.googleapis.com` (rejected there, as a fake token must be). The live exchange and impersonation
  are not tested.
- No `circleci/gcp-cli` orb and no `gcloud` in this repo (TL decision, QA round 1: the API pipeline dropped the orb
  too).

## R5. Hosting: SPA fallback, caching and missing assets

Revised in QA round 1 (D2). The first version rewrote every path (`**`) to `index.html` and cached `/assets/**` for a
year (`immutable`). A request for a missing hashed file then answered `index.html` with 200 and a one-year cache. The
claim that "hashed names are never reused" was wrong: a rollback, a revert or a re-run tag brings back exactly the
old names, and a browser that had cached the wrong answer under such a name would keep failing for a year.

**Evidence**

- Rewrites apply only when no file exists at the path, the first matching rule wins, and a rule can exclude paths
  with a negated glob; the docs' own example is `"source": "!/@(js|css)/**", "destination": "/index.html"`
  ([full-config, rewrites](https://firebase.google.com/docs/hosting/full-config#rewrites)).
- Headers: "a URL pattern that, if matched to the initial request URL, triggers Hosting to apply the custom header
  … To create a header to match against your custom 404 page, use 404.html as your source or regex value"
  ([full-config, headers](https://firebase.google.com/docs/hosting/full-config#headers)). The docs don't say whether
  a request-path rule (such as `/assets/**`) also applies when the answer is a 404.
- superstatic, the engine of firebase-tools' Hosting emulator, applies every rule matching the request path to every
  answer, 404 included (`lib/middleware/headers.js` sets them through `on-headers` at `writeHead`, whatever the
  status), in config order, a later rule overwriting an earlier one.
- Hosting's CDN caches a 404 for 10 minutes and clears its cache on every release
  ([manage-cache](https://firebase.google.com/docs/hosting/manage-cache)). The browser cache is not cleared.
- Browsers cache a 404 that carries an explicit `max-age` like any other answer.

**Decision** (safe whichever way production applies headers to 404s):

1. Rewrite `!/assets/**` → `/index.html` instead of `**`. Paths outside `/assets/` keep the SPA fallback; a missing
   `/assets/*` file gets Hosting's 404 page with status 404, never `index.html` with 200. Checked in superstatic
   (`/`, `/languages`, `/assets`, `/assetsx/y`, `/a/assets/b.js` rewrite; `/assets/a.js` doesn't).
2. `/assets/**` → `Cache-Control: public, max-age=600` (no `immutable`). If production applies this rule to a 404
   too, a browser keeps that 404 for at most 10 minutes, the same bound Hosting's CDN uses for 404s; after a rollback
   every browser loads the restored file within 10 minutes, or at once on a hard reload.
3. `404.html` → `Cache-Control: no-cache`, for the reading where a 404 takes the `404.html` rule instead.

**Trade-off**: hashed files are revalidated (an `ETag` request answered `304`, no body) after 10 minutes instead of
never. For a staff CMS on HTTP/2 that is a few small requests per visit. A year-long lifetime would need a rule that
can't attach to a 404, and Hosting has no such rule (headers match the path, not the status or the file).

**The app's recovery**: a chunk that answers 404 (or HTML) fails its dynamic import; `routeError.ts` recognizes the
browsers' messages ("Failed to fetch dynamically imported module" and the Firefox and Safari equivalents) as a chunk
error, and the error screen offers **Reload page**, which fetches the current `index.html` (`no-cache`) and its
chunks. A retry in place can't work (`React.lazy` keeps the rejected import), which is why it reloads.

**Rollback**: through the pipeline only (re-run an earlier tag's workflow; for test, revert on `main`). A Firebase
console rollback would bypass the build checks and the smoke test and isn't recorded in git, so the docs don't offer
it.

**Other headers**

- `**` → `Cache-Control: no-cache` plus the security headers, listed first; `/assets/**` (later) overrides
  `Cache-Control`. The live smoke test checks both values on every deploy, so a difference in production fails the
  deploy job.
- Local check (Windows): the 15.32.1 Hosting emulator serves the rewrites but applied no header rule here. Its
  engine, superstatic, normalizes globs with the OS path separator (`glob-slash`), so on Windows `/assets/**` becomes
  a backslash path that never matches. Headers were therefore checked with superstatic's own server (what the
  emulator runs) plus a test-only shim that keeps forward slashes. Linux (CircleCI) and production Hosting are not
  affected.
- `X-Frame-Options: SAMEORIGIN`, not `DENY`: the mock build shows previews in an iframe of its own
  `mock-preview.html`. In `http` mode previews come from the API, whose own headers govern framing.
- No Content-Security-Policy: `index.html` has an inline `<style>` and MUI's Emotion injects `<style>` elements at run
  time, so any useful CSP needs `style-src 'unsafe-inline'` (or nonces) and a reviewed `connect-src` per environment.
  A later, separate spec (TL decision). No HSTS header from us: Firebase Hosting serves HTTPS only.

## R6. Smoke test

`scripts/ci/smoke.sh` reads the entry script name from the local `dist/index.html` (the build just deployed) and checks
the live site: `/` (200, references the entry, `no-cache`, `nosniff`), the entry script (200, JavaScript,
`max-age=600`), the deep link `/languages` (200, references the entry), and a missing `/assets/` file (404). It tries
`$APP_URL` and falls back to `https://$FIREBASE_SITE.web.app` (with a log line) when `$APP_URL` doesn't answer 200.

Revised (QA round 1, D4): the deploy jobs run in a serial group per site, so no other pipeline deploy can replace the
release between `deploy.sh` and `smoke.sh`. "Another release is live" therefore means the release didn't take effect
or someone deployed outside the pipeline; it is retried only briefly (3 attempts, 10 s apart) for CDN propagation and
then fails with that explanation.

## R7. CircleCI specifics

- Image `cimg/node:22.23.3` (newest 22.x tag on Docker Hub on 2026-10-07; engines `>=22.18`).
- npm cache: `~/.npm` keyed `v1-npm-{{ checksum "package-lock.json" }}`.
- Jest on CircleCI: the Docker executor reports the host's CPU count, so Jest would start dozens of workers on a
  2-vCPU `medium` machine. `jest.config.js` sets `maxWorkers: 2` when `CI=true` (CircleCI sets it); local runs are
  unchanged.
- Filters: a job runs for a tag only when it (and every job it requires) has a `tags` filter. `gates` has
  `tags: only: /^v\d+\.\d+\.\d+$/` (and all branches); `deploy-test` has `branches: only: main` (no tag filter, so never
  on tags); `hold-prod` and `deploy-prod` have `branches: ignore: /.*/` and the tag filter.
- Scripts are invoked as `bash scripts/ci/<x>.sh` so the executable bit doesn't matter on a Windows checkout;
  `.gitattributes` keeps `*.sh` at LF.

## R8. Serial deploys (QA round 1, D4)

`serial-group` on a workflow job makes jobs with the same group name run one at a time, across the organization, in
pipeline order. Groups: `<< pipeline.project.slug >>/deploy-test` and `<< pipeline.project.slug >>/deploy-prod`
(the project slug keeps them apart from the API's groups). Checked with `circleci config validate`.

## R9. Prod only from commits on main (QA round 1, D5)

`deploy.sh prod` fetches `main` (`git fetch origin +refs/heads/main:refs/remotes/origin/main`, unshallowing first if
the checkout is shallow) and requires `git merge-base --is-ancestor HEAD origin/main`. It runs before the credential
file is written. A hotfix therefore has to merge to `main` (and pass `deploy-test`) before it can be tagged. The API
pipeline enforces the equivalent by promoting only an image that passed test.

## R10. firebase-debug.log as an artifact (QA round 1)

firebase-tools writes `firebase-debug.log` in the working directory when a command fails. Its debug lines include
request URLs and bodies, and on a network error `JSON.stringify` of the fetch options (`apiv2.js`), which can carry the
`Authorization: Bearer` access token. The OIDC token itself goes to STS through google-auth-library, not through that
logger, and gaxios redacts request bodies in its errors. To be safe regardless, `deploy.sh` (on failure only) writes a
copy to `ci-artifacts/firebase-debug.log` with these removed: the literal `$CIRCLE_OIDC_TOKEN`, anything shaped like
a JWT (`eyJ….….…`), Google access tokens (`ya29.…`), `Bearer …` values, and `access_token` / `id_token` /
`refresh_token` / `subject_token` values; then deletes the original. The job stores `ci-artifacts/` with
`store_artifacts` (`when: on_fail`).

## R11. shellcheck (QA round 1, D1)

shellcheck 0.11.0 flagged `FIREBASE_TOOLS_VERSION` as unused in `lib.sh` (SC2034; it is used by the scripts that
source it) and the single-quoted Node program in `deploy.sh` (SC2016; the `${…}` there are JavaScript template
literals, not shell). Both are disabled at that line with a reason. `gates` installs shellcheck 0.11.0 from the
official release tarball, checks its SHA-256 (`8c3be12b05d5c177a04c29e3c78ce89ac86f1595681cab149b65b97c4e227198`,
computed from the downloaded release; the project publishes no checksum file) and runs `shellcheck -x
scripts/ci/*.sh`.

## R12. QA round 2 (N2–N4)

- **Cleanup order (N3)**: the exit trap first switches off errexit (`set +e`), removes the temporary credentials, and
  moves the original `firebase-debug.log` out of the working directory into a private temporary file (or deletes it
  when the deploy succeeded). Only then does it try to write the scrubbed copy, and it deletes the private copy
  whatever happens. A failed scrub can therefore leave nothing behind but, at most, no artifact. The logic is a
  `lib.sh` function (`deploy_cleanup`) so `test-ci.sh` can exercise it directly.
- **Field names (N2)**: besides the literal OIDC token, JWT shapes, `ya29.` tokens and `Bearer` values, any field
  whose name contains `token`, `secret` or `password` (case-insensitive, so `accessToken`, `idToken`, `token`,
  `client_secret`, `subject_token`, …), in JSON (`"name": "value"`) or form/query (`name=value`) form, has its value
  redacted. Over-redaction (for example `token_url`) is accepted.
- **Expansions (N4)**: `vite_setting` reads the committed file alone, so a `${OTHER}` / `$OTHER` expansion that
  refers to another env file or the shell would read differently here than in the build. `check_settings` refuses any
  `$` on a line that sets `VITE_API_MODE` or `VITE_API_BASE_URL` (fail closed: a `$` in a trailing comment on such a
  line is refused too), so the committed values are literal. The post-build bundle check still compares what was
  baked in.

