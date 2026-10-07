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
- cms.md §3 says "GCP login uses the `circleci/gcp-cli` orb in OIDC mode". This repo doesn't use the orb (no `gcloud`
  needed); the API repo, which needs `gcloud`, can. Flagged in the report.

## R5. Hosting headers

- `**` → `Cache-Control: no-cache` plus the security headers; `/assets/**` → `Cache-Control: public,
  max-age=31536000, immutable`, listed **after** `**`. Headers are matched on the request path, so a deep link (served
  `index.html` by the rewrite) gets `no-cache` from `**`. Both rules set `Cache-Control` for an asset; the later rule
  wins in superstatic (the Hosting emulator: it applies matching rules in order, `setHeader` overwriting), which is
  also the behavior common Firebase SPA configs rely on. The live smoke test checks both headers on every deploy, so
  a difference in production fails `deploy-test` rather than going unnoticed.
- Local check (Windows): the 15.32.1 Hosting emulator serves the rewrites but applied no header rule here. Its
  engine, superstatic, normalizes globs with the OS path separator (`glob-slash`), so on Windows `/assets/**` becomes
  a backslash path that never matches. Headers were therefore checked with superstatic's own server (what the
  emulator runs) plus a test-only shim that keeps forward slashes. Linux (CircleCI) and production Hosting are not
  affected.
- A missing file under `/assets/` also falls back to `index.html`, and gets the `immutable` header. Hashed names are
  never reused, so only a client still running an old `index.html` can request one; it fails to load that chunk (the
  lazy boundary's error and retry), and reloading fetches the new `index.html`. Excluding `/assets/**` from the
  rewrite would need a negated glob whose support in production Hosting isn't verified, so the plain `**` fallback
  the task asks for is kept.
- `X-Frame-Options: SAMEORIGIN`, not `DENY`: the mock build shows previews in an iframe of its own
  `mock-preview.html`. In `http` mode previews come from the API, whose own headers govern framing.
- No Content-Security-Policy: `index.html` has an inline `<style>` and MUI's Emotion injects `<style>` elements at run
  time, so any useful CSP needs `style-src 'unsafe-inline'` (or nonces) and a reviewed `connect-src` per environment;
  that needs testing against both builds in a browser and is left for a later change. No HSTS header: Firebase Hosting
  already sends one.

## R6. Smoke test

`scripts/ci/smoke.sh` reads the entry script name from the local `dist/index.html` (the build just deployed) and checks
the live site: `/` (200, references the entry, `no-cache`, `nosniff`), the entry script (200, `immutable`), and the
deep link `/languages` (200, references the entry). It tries `$APP_URL` and falls back to
`https://$FIREBASE_SITE.web.app` (with a log line) when `$APP_URL` doesn't answer 200; it retries a few times for
propagation. Checked against the Hosting emulator serving the committed `firebase.json`.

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
