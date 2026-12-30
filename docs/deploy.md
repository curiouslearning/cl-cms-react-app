# Deploying cl-cms-app

CI/CD is GitHub Actions (`.github/workflows/`, specs/014-env-pipeline). The model, the GitHub Environments and secrets,
and the setup steps live in cl-cms-infra-tofu `docs/ENV-PIPELINE.md`. The SPA ships as the **web image** (below) on the
test VM, behind the stack's Caddy, on the same origin as the API. **Only test builds or deploys anything**; dev and prod
are placeholders that fail closed.

## At a glance

| When | Workflow / jobs | Environment, secrets |
| --- | --- | --- |
| Pull request into `main` or `develop` | `ci.yml`: `verify` (`npm run verify`), `ci-scripts` (bash -n, shellcheck, `test-ci.sh`, both settings builds), `workflows` (actionlint, zizmor), `image` (the web image, built, not pushed). The same four checks for both; they must be green before a merge into `main` or `develop` (constitution, "CI on every pull request"; Git Issue #38), though GitHub does not enforce it on either branch today. No image is published and no deploy is requested from a pull request or from `develop` | none |
| Push to `main` | `ci.yml` (the same checks) → `publish-image` (`scripts/ci/publish-image.sh`: `web:<sha>` in cms-test mode, built once per commit, digest recorded) → `request-test-deploy` (`scripts/ci/request-test-deploy.sh`: a pin pull request on cl-cms-infra-tofu; its merge deploys test and tags the image `tested-<sha>`) | `publish-image`: Environment `test` (keyless WIF: `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_PUBLISHER_SERVICE_ACCOUNT` (the registry-writer-only publisher), `AR_REPO`). `request-test-deploy`: Environment `test` (the same main-only one), repo variable `INFRA_REPO`, **Environment secret** `INFRA_REPO_TOKEN` of `test` (not a repo secret, so no other branch's workflow can read it) |
| By hand | `dev.yml`: placeholder, fails closed | none |

- A pull request whose base is changed to `develop` or `main` gets no run until its next push or a re-run.
- Build settings stay committed per mode (`.env.cms-test`, `.env.cms-prod`; [env.README.md](../env.README.md)).
  `scripts/ci/build.sh test|prod` checks them and the bundle; the image is built with `BUILD_MODE=cms-test` (same
  origin). Prod will take the same image once `.env.cms-prod` is same-origin too (specs/014-env-pipeline, follow-up 2).
- **Retired**: CircleCI (`.circleci/config.yml` is deleted; `src/app/webImage.spec.ts` now reads the Node version from
  `ci.yml`'s `NODE_VERSION`) and Firebase Hosting (`firebase.json` and its test are deleted; the web image's own
  behaviour, below, is what `src/app/webImage.spec.ts` and `scripts/web-image/check-server.mjs` check). The
  release-please flow and its scripts are gone. Firebase is still used for Google sign-in (spec 010), not for hosting.

## Checking changes locally

```bash
npm run verify
bash scripts/ci/test-ci.sh                     # needs npm ci and git
for f in scripts/ci/*.sh; do bash -n "$f"; done
docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:1.7.12 -color   # the workflows
```

## The web image (test VM, spec 012)

On the test VM (`cl-cms-test`, one Compute Engine VM with Docker Compose) the CMS runs as containers: an edge Caddy
(TLS for the `sslip.io` host; `/api/*` → the API container; everything else → this **web** container), the API and
Postgres.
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

How it serves (the same behaviour the retired Firebase Hosting setup had):

| Request | Answer |
| --- | --- |
| `/`, any app route (`/languages`, `/apps/x/contents/y/`, with or without a trailing slash) | `200` with `index.html`, `Cache-Control: no-cache` |
| An existing `/assets/*` file (content-hashed) | `200`, `Cache-Control: public, max-age=31536000, immutable` |
| A missing `/assets/*` file | `404`, `no-store`: never `index.html`, never cached as immutable |
| Other site files (`/favicon.svg`, `/prefetch.json`) | `200`, `no-cache` |
| `/api`, `/api/*` | `404 Not found`, `no-store`. The edge must send these to the API; this container never serves them |
| `/healthz` | `200 ok`, `no-store` |
| Every answer, errors included | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy: camera=(), microphone=(self), geolocation=(), payment=(), usb=()`; no `Server` header; gzip or zstd when asked |

No trailing-slash redirect: the app accepts both forms.

### What the edge must do

- Terminate TLS for the public host, and set HSTS there if wanted.
- Route `/api/*` (and `/api`) to the API container, and everything else to `web:8080` over plain HTTP.
- Pass the `Host` through. The web container doesn't care about it; the API builds its public links from its own
  settings.
- The API's session cookie works as-is on the one origin. It is first-party, so its name doesn't matter here (the
  name was a Firebase Hosting constraint only).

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

# 4. The behaviour check: every row of the table above (25 checks: 12 `check(` calls, some run once per
#    path or header in a loop; recounted 2026-12-11)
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
