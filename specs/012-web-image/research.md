# Research: Web image

## R1. The static server: Caddy

- **Decision**: Caddy 2.11.7 (`caddy:2.11.7-alpine`, pinned by digest).
- **Why**:
  - The whole behaviour fits a short config: `try_files {path} /index.html` for the SPA, `handle` blocks per path,
    a `file` matcher so the immutable header is set only on files that exist, and `respond` for `/healthz` and
    `/api`.
  - It's one static binary. T001 first checked the exact Caddyfile with the release's SHA-512-verified Windows binary
    (25/25 on a fixture site and a real `cms-test` build). Since then the user decided that no server binaries run on
    the development machine (T005): behaviour checks run against the container, in Docker, once Docker is available.
  - It's Apache-2.0, actively maintained, and the edge already uses Caddy, so operators read one config language.
- **Rejected**: `nginx-unprivileged` (its config can't be run here; `add_header` in a `location` drops the inherited
  security headers, a classic trap); `busybox httpd` (no per-path headers, no SPA fallback); a Node server (our own
  code to maintain, and a bigger image).

## R2. Non-root and no state

- `USER 10001:10001`. Numeric, so no user database entry is needed in the image and Kubernetes-style
  `runAsNonRoot` checks pass. The copied site is world-readable.
- Caddy normally writes its autosaved config and data (certificates, locks). With `admin off`,
  `persist_config off` and `auto_https off` it has nothing to keep, and `XDG_CONFIG_HOME` / `XDG_DATA_HOME` point at
  `/tmp`, so a read-only root filesystem works with `/tmp` as tmpfs.
- Port 8080 needs no privilege.

## R3. Caching

- `/assets/**` files exist only under content-hashed names from Vite, so `public, max-age=31536000, immutable` is
  safe. `firebase.json` uses `max-age=600` there (spec 004, research R5) only so that browsers that met a 404 for a
  missing chunk during a bad release recover. Here the long cache is applied **only to files that exist** (the `file`
  matcher), and a 404 is `no-store`, so the same recovery holds with a long cache.
- Everything else (`index.html`, the fallback, `favicon.svg`, `prefetch.json`, `mock-preview.html`) is `no-cache`, as
  `firebase.json`'s `**` block.

## R4. Paths

- `/api` and `/api/*` get `404 Not found`, `no-store`. The matcher is exact (`path /api /api/*`), so `/apiary` stays an
  app route.
- `/healthz` → `200 ok`, `no-store`, answered before any file lookup.
- The trailing-slash redirect isn't mirrored: `try_files` serves the app for `/x` and `/x/` alike, and the app's
  router accepts both.
- Compression: `encode zstd gzip`, as Hosting compresses.

## R5. The build

- `npm ci` with the lockfile, then `npm run build -- --mode ${BUILD_MODE}` (typecheck + Vite), the same command
  `scripts/ci/build.sh` runs. `BUILD_MODE` defaults to `cms-test` and selects `.env.<mode>`.
- The `.dockerignore` is an allowlist. It sends `package*.json`, `index.html`, `public/`, `src/`, `vite.config.ts`,
  `tsconfig*.json` and `.env.cms-*` (not `*.local`), so no developer override, `node_modules` or old `dist` can leak
  in.
- `scripts/ci/build.sh` isn't used in the image: it needs bash (not in `node:alpine`) and guards against shell
  variables a clean container doesn't have. The settings checks (`check_bundle`) stay in CI. `check-server.mjs --url`
  verifies a built container.

## R6. What only a real `docker build` proves

- The digests resolve and both stages run on the builder's architecture.
- `npm ci` and the build succeed inside Alpine (musl).
- The `COPY --from` paths, `USER`, `EXPOSE`, `HEALTHCHECK` (busybox `wget` exists in the Caddy image), and Caddy
  starting as UID 10001 with `/tmp` writable.
- The serving behaviour itself: run `node scripts/web-image/check-server.mjs --url http://127.0.0.1:8080` against the
  started container (the exact commands are in `docs/deploy.md`, "The web image").
