# Test Plan: Web image (the SPA as a container)

**Feature**: `specs/012-web-image/` | **Branch**: `012-web-image` | **Date**: 2026-10-21
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (with the Docker checks in §5 still to run)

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
| Behaviour (needs a running container) | `node scripts/web-image/check-server.mjs --url …` (HTTP only) | run where Docker is available (§5) |
| Image lint and build | hadolint, `caddy validate` / `fmt`, `docker build` (all in containers) | §5 |

**Environments**: Node 22 on Windows 11 (gates). No Docker on this machine. By the user's decision, no server
binaries run here (T005).

## 3. Traceability Matrix

| Story | Acceptance criterion | Covered by | Status |
| ----- | -------------------- | ---------- | ------ |
| US1-1 | `/` and deep links → `index.html`, `no-cache`, security headers | `webImage.spec.ts` → "caches only existing assets as immutable, and falls back to index.html outside /assets", "sends the same security headers as firebase.json’s pages, and drops the Server header (FR-004)"; behaviour: `check-server.mjs` "/… → 200 index.html, no-cache (US1-1)" | ✅ config · ⏳ container |
| US1-2 | Existing asset → immutable | `webImage.spec.ts` (same case: `@file file` + immutable header); `check-server.mjs` "… → 200, immutable (US1-2)" | ✅ config · ⏳ container |
| US1-3 | Missing asset → 404, never `index.html`, not immutable | `webImage.spec.ts` (no `try_files` under `/assets`; header only `@file`); `check-server.mjs` "… → 404, never index.html, not immutable (US1-3)" | ✅ config · ⏳ container |
| US1-4 | `/api`, `/api/*` → 404, not cached | `webImage.spec.ts` → "answers /healthz and refuses /api before any file lookup (FR-005, FR-006)"; `check-server.mjs` "… → 404 no-store, never the app (US1-4)" | ✅ config · ⏳ container |
| US1-5 | `/healthz` → 200 | `webImage.spec.ts` (same case); `check-server.mjs` "/healthz → 200 no-store (US1-5)" | ✅ config · ⏳ container |
| US1-6 | Other site files → `no-cache` | `webImage.spec.ts` (catch-all `no-cache`); `check-server.mjs` "/favicon.svg → 200 no-cache (US1-6)" | ✅ config · ⏳ container |
| US2-1 | Default build is `cms-test` | `webImage.spec.ts` → "builds from the lockfile in the settings mode of a build argument, cms-test by default (FR-007)" | ✅ config · ⏳ `docker build` |
| US2-2 | Another mode by build argument | same case (`ARG BUILD_MODE` → `--mode "${BUILD_MODE}"`) | ✅ config · ⏳ `docker build` |
| US2-3 | Digest pins, `npm ci`, non-root :8080, health check | `webImage.spec.ts` → "pins both base images by digest (FR-008)", "builds with the Node version CI uses, within the engines range", "serves with Caddy as a non-root user on :8080, with a health check and no writable state outside /tmp (FR-001)" | ✅ config · ⏳ `docker build` |
| US2-4 | No `.env.local`, `node_modules`, `dist` in the context | `webImage.spec.ts` → "sends only what the build needs: an allowlist without local overrides, node_modules or dist (FR-008)" | ✅ |
| FR-007 | No runtime settings | `webImage.spec.ts` → "needs no runtime settings: no environment placeholders (FR-007, T005)" | ✅ |
| T006 | LF endings for the image files | `webImage.spec.ts` → ".gitattributes pins %s to LF" | ✅ |

## 4. Edge Cases

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| `/apiary` is an app route, not the API | `@api path /api /api/*` (exact) in the config spec; `check-server.mjs` "/apiary → 200 index.html" | ✅ config · ⏳ container |
| Deep link with a trailing slash | `check-server.mjs` "/apps/a1/contents/c1/ → 200" | ⏳ container |
| `/assets/` (a directory) | `check-server.mjs` "/assets/ → 404" | ⏳ container |
| Security headers on error answers | `webImage.spec.ts` → "sends them on error answers too (handle_errors starts with fresh headers)" | ✅ config · ⏳ container |
| Read-only root filesystem | Dockerfile `XDG_*=/tmp`; §5 step 3 runs `--read-only --tmpfs /tmp` | ⏳ container |

History: before the user's no-binaries decision, T001 ran `check-server.mjs` against Caddy 2.11.7's SHA-512-verified
Windows binary. It found the one real defect so far (`handle_errors` dropped the security headers; fixed in T001
before its commit). It then passed 25/25 on a fixture site and on a real `cms-test` build. That mode, and the binary,
were removed in T005.

## 5. Still to run (Docker)

The exact commands are in [docs/deploy.md](../../docs/deploy.md) §7, "Checks to run where Docker is available":

1. hadolint v2.15.1 (pinned by digest) on the `Dockerfile`.
2. `caddy validate` and `caddy fmt --diff` in the pinned Caddy image.
3. `docker build`, a `--read-only --tmpfs /tmp` run to `healthy`, `id -u` = 10001.
4. `check-server.mjs --url http://127.0.0.1:8080`: 25 checks.
5. Curl spot checks.

**Only a real `docker build` and run prove:**

- the digests resolve and both stages run on the builder's architecture;
- `npm ci` and the typecheck + Vite build succeed on Alpine (musl);
- the `COPY` paths, `USER 10001`, `EXPOSE`, and the `HEALTHCHECK` (busybox `wget` in the Caddy image);
- that Caddy starts as UID 10001 with only `/tmp` writable;
- every serving behaviour on Linux with the real build.

## 6. Results

| Gate | Result | Notes |
| ---- | ------ | ----- |
| lint | ✅ | |
| typecheck | ✅ | |
| test | ✅ 2552/2552 (139 suites) | Jest at half the cores; `webImage.spec.ts` 15 cases |
| build | ✅ | |
| size | ✅ 135.99 kB of 150 kB | unchanged (no app code changed) |

Coverage is unchanged: no app source changed; the image files aren't JavaScript.

## 7. Known Gaps & Risks

- Every behaviour row is ⏳ until a Docker run (§5). The config-level spec reads the Caddyfile's text, so it catches
  removed or reordered rules but not Caddy's interpretation of them.
- `firebase.json` and the Caddyfile duplicate the security headers. `webImage.spec.ts` keeps them equal.
- Asset caching differs on purpose: a year, immutable, here vs 600 s on Hosting (research R3).

## 8. Sign-off

| Role | Name | Date | Decision |
| ---- | ---- | ---- | -------- |
| Developer | cms-app-dev (Claude) | 2026-10-21 | Ready for QA; Docker checks pending |
| Reviewer | | | |
