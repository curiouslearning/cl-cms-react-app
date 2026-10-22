# Test Plan: Web image (the SPA as a container)

**Feature**: `specs/012-web-image/` | **Branch**: `012-web-image` | **Date**: 2026-10-23
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

## 1. Scope

### In scope

- US1: the server config (`docker/web/Caddyfile`): the SPA fallback, asset caching and 404s, `no-cache` pages, the
  security headers, `/api` refused, `/healthz`.
- US2: the `Dockerfile` and `.dockerignore`: pinned bases, the build argument, `npm ci`, non-root on :8080, the health
  check, the build context.

### Out of scope

- The edge proxy, the Compose stack and the VM (devops).
- CI building and publishing the image (later rework of `011-github-actions`).

## 2. Test Approach

| Level | Tooling | Location |
| ----- | ------- | -------- |
| Config contract (in the gates) | Jest over the config text | `src/app/webImage.spec.ts` |
| Behaviour (against the running image) | `check-server.mjs --url …` (HTTP only), run from a `node:22-bookworm-slim` container in the web container's network | §5 |
| Image build and run | `docker build` (both modes), a hardened `docker run`, `caddy validate` / `fmt` in the pinned Caddy image | §5 |

**Environments**: gates in `node:22-bookworm-slim` containers (Docker 29.9.2, WSL Ubuntu 24.04; the host has no Node).
The image built and ran on the same Docker (linux/amd64). By the user's decision, no server binaries run on the host
(T005): everything runs in containers.

## 3. Traceability Matrix

"Container" means `check-server.mjs --url` against the real image, both build modes, at 430d351 (§5).

| Story | Acceptance criterion | Covered by | Status |
| ----- | -------------------- | ---------- | ------ |
| US1-1 | `/` and deep links → `index.html`, `no-cache`, security headers | `webImage.spec.ts` → "caches only existing assets as immutable, and falls back to index.html outside /assets", "sends the same security headers as firebase.json’s pages, and drops the Server header (FR-004)"; `check-server.mjs` "/… → 200 index.html, no-cache (US1-1)", "… carries the security headers (FR-004)" | ✅ config · ✅ container |
| US1-2 | Existing asset → immutable | `webImage.spec.ts` (same case: `@file file` + immutable header); `check-server.mjs` "/assets/index-….js → 200, immutable (US1-2)" | ✅ config · ✅ container |
| US1-3 | Missing asset → 404, never `index.html`, not immutable | `webImage.spec.ts` (no `try_files` under `/assets`; header only `@file`); `check-server.mjs` "… → 404, never index.html, not immutable (US1-3)" ×3 | ✅ config · ✅ container |
| US1-4 | `/api`, `/api/*` → 404, not cached | `webImage.spec.ts` → "answers /healthz and refuses /api before any file lookup (FR-005, FR-006)"; `check-server.mjs` "… → 404 no-store, never the app (US1-4)" ×4 | ✅ config · ✅ container |
| US1-5 | `/healthz` → 200 | `webImage.spec.ts` (same case); `check-server.mjs` "/healthz → 200 no-store (US1-5)"; the image `HEALTHCHECK` reached `healthy` in 6 s | ✅ config · ✅ container |
| US1-6 | Other site files → `no-cache` | `webImage.spec.ts` (catch-all `no-cache`); `check-server.mjs` "/favicon.svg → 200 no-cache (US1-6)" | ✅ config · ✅ container |
| US2-1 | Default build is `cms-test` | `webImage.spec.ts` → "builds from the lockfile in the settings mode of a build argument, cms-test by default (FR-007)"; `docker build .` succeeded, and its bundle has no `cms-api-next.curiouslearning.net` (same-origin API) | ✅ config · ✅ `docker build` |
| US2-2 | Another mode by build argument | same case (`ARG BUILD_MODE` → `--mode "${BUILD_MODE}"`); `docker build --build-arg BUILD_MODE=cms-prod .` succeeded, its bundle carries `.env.cms-prod`'s `VITE_API_BASE_URL` (`https://cms-api-next.curiouslearning.net`, 1 file), and it passed the same 25 checks | ✅ config · ✅ `docker build` |
| US2-3 | Digest pins, `npm ci`, non-root :8080, health check | `webImage.spec.ts` → "pins both base images by digest (FR-008)", "builds with the Node version CI uses, within the engines range", "serves with Caddy as a non-root user on :8080, with a health check and no writable state outside /tmp (FR-001)"; the digests resolved, `npm ci` + the build ran on Alpine, `id -u` = 10001, `.Config.User` = `10001:10001` | ✅ config · ✅ `docker build` |
| US2-4 | No `.env.local`, `node_modules`, `dist` in the context | `webImage.spec.ts` → "sends only what the build needs: an allowlist without local overrides, node_modules or dist (FR-008)" (T007 evaluates the patterns as Docker does). Built with a local `.env.local`, `dist` and `node_modules` present: the build stage's `/app` holds only `.env.cms-test` / `.env.cms-prod`, no `.env.local`, `coverage`, `scripts` or `.git` (its `node_modules` / `dist` are `npm ci`'s and the build's own) | ✅ config · ✅ `docker build` |
| FR-007 | No runtime settings | `webImage.spec.ts` → "needs no runtime settings: no environment placeholders (FR-007, T005)"; both images ran with no `-e` / env file | ✅ |
| T006 | LF endings for the image files | `webImage.spec.ts` → ".gitattributes pins %s to LF" | ✅ |

## 4. Edge Cases

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| `/apiary` is an app route, not the API | `@api path /api /api/*` (exact) in the config spec; `check-server.mjs` "/apiary → 200 index.html, no-cache" | ✅ config · ✅ container |
| Deep link with a trailing slash | `check-server.mjs` "/apps/a1/contents/c1/ → 200 index.html" | ✅ container |
| `/assets/` (a directory) | `check-server.mjs` "/assets/ → 404" | ✅ container |
| Security headers on error answers | `webImage.spec.ts` → "sends them on error answers too (handle_errors starts with fresh headers)"; `check-server.mjs` "… 404 carries the security headers" | ✅ config · ✅ container |
| Compression, no `Server` header | `webImage.spec.ts` (`encode`, `-Server`); `check-server.mjs` "is compressed on request", "no Server header" | ✅ config · ✅ container |
| Read-only root filesystem, no capabilities | run with `--read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges`: started, `healthy`, served every check (T009's `setcap -r` verified: `getcap /usr/bin/caddy` is empty) | ✅ container |
| Shutdown within the 10 s budget | `docker stop` returned in 0.27–0.33 s (T008, `grace_period 5s`) | ✅ container |
| No anonymous volumes | `.Config.Volumes` is `null` in the base and both built images (T012) | ✅ |

History: before the user's no-binaries decision, T001 ran `check-server.mjs` against Caddy 2.11.7's Windows binary; it
found the one real serving defect (`handle_errors` dropped the security headers; fixed before T001's commit).

## 5. Image checks (Docker)

Run 2026-10-22/23 on Docker 29.9.2 (WSL), at 430d351, with the commands in
[docs/deploy.md](../../docs/deploy.md) §7. QA's independent run on 2026-10-22 (at 68d82b3) got the same: 25/25,
`caddy validate` / `fmt` clean.

| Step | Result |
| ---- | ------ |
| `caddy validate` (pinned `caddy:2.11.7-alpine@sha256:d8542f…`) | ✅ `Valid configuration` |
| `caddy fmt --diff` | ✅ no diff |
| `docker build -t cl-cms-web .` (`cms-test`) | ✅ |
| `docker build --build-arg BUILD_MODE=cms-prod .` | ✅ (bundle carries the prod API base URL; the `cms-test` one doesn't) |
| Run each image `--read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges -p 127.0.0.1:5714:8080` | ✅ `healthy` after 6 s, `id -u` = 10001 |
| `check-server.mjs --url` (from `node:22-bookworm-slim` in the container's network) | ✅ 25 checks, 0 failed (`cms-test`); ✅ 25 checks, 0 failed (`cms-prod`) |
| Through the published host port 5714 | ✅ `/healthz` → `ok`, `/api/me` → 404, `/languages` → `Cache-Control: no-cache` |
| `docker stop` | ✅ 0.27 s / 0.28 s |
| Clean-up | containers removed (`--rm`), the `cl-cms-web:012-qa*` tags removed; the `cl-cms-local` Compose project untouched |
| hadolint v2.15.1 | ⏭ not run (the pinned hadolint image isn't on this machine; pulling it needs the user's go-ahead) |

## 6. Results

### Latest `npm run verify` (at 430d351, `node:22-bookworm-slim`)

| Gate | Result | Notes |
| ---- | ------ | ----- |
| lint | ✅ | oxlint: 0 warnings, 0 errors |
| typecheck | ✅ | |
| test | ✅ 2578/2578 (139 suites) | `webImage.spec.ts` included |
| build | ✅ | |
| size | ✅ 135.99 kB of 150 kB | unchanged (no app code changed) |

### Coverage (`npm run test:coverage`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| All files | 95.76% | 88.9% | 97.27% | 97.49% |

No app source changed in this feature; the image files aren't JavaScript, so they're outside coverage.

## 7. Known Gaps & Risks

- The image checks aren't in `npm run verify` (they need Docker). CI building the image is a later rework of
  `011-github-actions`; until then they're a manual step (§5).
- hadolint hasn't run (§5).
- Only linux/amd64 was built here. The bases are multi-arch indexes, so arm64 should work but is unproven.
- `firebase.json` and the Caddyfile duplicate the security headers. `webImage.spec.ts` keeps them equal.
- Asset caching differs on purpose: a year, immutable, here vs 600 s on Hosting (research R3).

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | cms-app-dev (Claude) | 2026-10-23 | Ready for QA |
| Reviewer | | | |

- **SC-001**: Every serving behaviour in US1 is checked against the real server with a built site: ✅ 25/25 against
  the image, both build modes.
- **SC-002**: The same image works for any host name the edge serves (nothing environment-specific baked in): ✅ the
  `cms-test` bundle has an empty API base URL and the server matches any host (`:8080`).
- **SC-003**: The five quality gates stay green and the start-up bundle is unchanged: ✅ (§6).

## Assumptions

- The edge proxy terminates TLS, routes `/api/*` to the API container and the rest to this one on port 8080, and sets
  HSTS if wanted.
