# Implementation Plan: Web image (the SPA as a container)

**Branch**: `012-web-image` (from `010-firebase-auth` at 4a20fd2) | **Date**: 2026-10-21 | **Spec**: [spec.md](./spec.md)

## Summary

A multi-stage `Dockerfile` at the repo root. A Node 22.23.3 (Alpine) stage runs `npm ci` and `npm run build -- --mode
$BUILD_MODE` (default `cms-test`). A Caddy 2.11.7 (Alpine) stage serves `dist/` as a non-root user on :8080 with the
`docker/web/Caddyfile`. That config holds the SPA fallback, asset caching, security headers, the `/api` 404 and
`/healthz`. An allowlist `.dockerignore` sends only what the build needs. Behaviour is proven against the real Caddy
binary by `scripts/web-image/check-server.mjs`, and the config's contract by a Jest spec. Decisions:
[research.md](./research.md).

## Technical Context

**Language/Version**: Dockerfile, Caddyfile, Node 22 scripts (`.mjs`), TypeScript Jest spec.

**Primary Dependencies**: no npm dependency. Two container base images (below).

**Testing**: Jest (`src/app/webImage.spec.ts`, config level, in the gates). `scripts/web-image/check-server.mjs` runs
the Caddy binary (or checks a running container by URL) and is run by hand and by the image pipeline, not by
`npm run verify`.

**Constraints**: no Docker on the development machine; `firebase.json` unchanged; every commit passes the five gates.

## Constitution Check

| Principle | Check |
| --- | --- |
| I. Strict types | The Jest spec and scripts are typed or plain ES modules with no `any`. ✅ |
| II. Feature architecture | No app code changes; the image files live at the root (`Dockerfile`, `.dockerignore`) and in `docker/web/`. ✅ |
| III. Tests | Each acceptance scenario maps to a check in `check-server.mjs` (behaviour) or `webImage.spec.ts` (contract). ✅ |
| IV. Green build | The five gates at every commit. The server check isn't a gate (it needs the binary); it runs in the image pipeline. ✅ |
| V–VII | No UI or bundle change. ✅ |
| VIII. Spec-driven | This folder; one commit per task. ✅ |
| IX. Dependencies | No npm package. The base images are justified below and recorded in CHANGELOG. ✅ |

### Base images

| Image | Pin | Problem solved | Alternatives considered | Licence |
| ----- | --- | -------------- | ----------------------- | ------- |
| `node:22.23.3-alpine` | `@sha256:0a7108bf6c7bf5de370ffb1a3ed6be93d405b43ff159f681a8d18c0e2bc2e402` (pushed 2026-09-23) | The build stage, the same Node as CI (`cimg/node:22.23.3`) and `engines` (`>=22.18`) | `node:22-slim` (Debian, bigger, same result) | MIT (Node), image: various OSS |
| `caddy:2.11.7-alpine` | `@sha256:d8542f48d34a9cf4e4c11a478865229840e87e4c96ea3f439101f31a5d35f75f` (v2.11.7 released 2026-10-03) | The static server: SPA fallback, per-path headers, compression and a health route in one small, readable config. It's a single binary that also runs on Windows, so the exact config is tested here without Docker (research R1) | `nginxinc/nginx-unprivileged` (non-root by default, but its config can't be run and tested on this machine, and the fallback with per-location headers is easy to get wrong with `add_header` inheritance); `busybox httpd` (no per-path headers or SPA fallback); a Node static server (a bigger image and our own code) | Apache-2.0 |

The digests are multi-arch index digests, so the pin also covers arm64 builders.

## Project Structure

```text
Dockerfile                      multi-stage build (node → caddy), non-root, :8080, HEALTHCHECK /healthz
.dockerignore                   allowlist: only what the build reads
docker/web/Caddyfile            the server config
scripts/web-image/check-server.mjs  behaviour check against a Caddy binary or a running container
src/app/webImage.spec.ts        contract check of the Dockerfile, .dockerignore and Caddyfile (Jest, in the gates)
docs/deploy.md                  "The web image" section
specs/012-web-image/            spec, plan, research, tasks, checklist, test-plan
```

## Complexity Tracking

None.
