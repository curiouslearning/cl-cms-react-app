---
description: "Task list for the web image"
---

# Tasks: Web image (the SPA as a container)

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md)

**Tests**: each task writes its checks first (Jest contract spec, or `check-server.mjs` against the Caddy binary), runs
them red, then implements. Every commit passes `npm run verify`.

## Phase 1: User Story 1 - Serve the SPA from the web container (P1)

- [X] T001 [US1] The server config `docker/web/Caddyfile` (research R1–R4) and its behaviour check
  `scripts/web-image/check-server.mjs` (`--caddy <binary>`: builds a fixture site, starts Caddy on a free port, checks
  US1 scenarios 1–6 and the edge cases; `--url <base>`: the same checks against a running container, finding an asset
  in its `index.html`). Spec: `src/app/webImage.spec.ts` (Caddyfile contract: listens on 8080 by default, `admin off`,
  the security headers equal `firebase.json`'s page headers, `/api` and `/healthz` handled before any file lookup).
  (FR-002–FR-006)

## Phase 2: User Story 2 - Build the image (P1)

- [X] T002 [US2] `Dockerfile` (node 22.23.3-alpine → caddy 2.11.7-alpine, both by digest; `ARG BUILD_MODE=cms-test`;
  `npm ci`; `npm run build -- --mode`; non-root `USER 10001`; `EXPOSE 8080`; `/tmp` XDG dirs; `HEALTHCHECK` on
  `/healthz`) and the allowlist `.dockerignore`. Spec: `src/app/webImage.spec.ts` (digest pins, Node matches CI and
  engines, default mode `cms-test`, non-root, port, health check, the build context excludes `.env.local`,
  `node_modules`, `dist`). (FR-001, FR-007, FR-008)

- [X] T005 Fix T001 (user decision: no server binaries on the development machine; checks run in Docker later):
  `check-server.mjs` checks a running container only (`--url`), and the Caddyfile drops the `WEB_ROOT` / `WEB_PORT`
  test knobs (fixed `:8080`, `/srv`). Spec: `src/app/webImage.spec.ts` (no environment placeholders in the Caddyfile;
  the check script never spawns a process).

- [X] T006 Keep LF line endings for the image files on every checkout (`.gitattributes`: `Dockerfile`, `.dockerignore`,
  `docker/**`), so a Windows checkout can't feed CRLF continuations to `docker build`. Spec: `webImage.spec.ts`.

## Phase 3: Polish

- [X] T003 Docs: `docs/deploy.md` "The web image" (build, run locally, what it expects from the edge, checks) and a
  CHANGELOG entry (the image, the two base images). (FR-009)
- [X] T004 Generate `specs/012-web-image/test-plan.md` (traceability, the binary check's output, gates, what only
  `docker build` proves).

## Phase 4: QA round 1 (2026-10-21, PASS WITH ISSUES)

- [X] T007 Fix T002: the `.dockerignore` check evaluates the patterns (last match wins) over sample paths (`.env`,
  `.env.local`, `.env.cms-test.local`, `node_modules/x`, `dist/index.html`, `.git/HEAD` excluded; the build's files
  included) and requires the `!` lines to be exactly the allowlist, so `!node_modules/`, `!.env*` or `!**` fail.
- [X] T008 Fix T001: `grace_period 5s` in the Caddyfile's global options, so the server exits cleanly well within the
  10 s SIGTERM budget of the infra contract. Spec: `webImage.spec.ts`.
- [X] T009 Fix T002: `RUN setcap -r /usr/bin/caddy` before `USER`. The official image gives the binary
  `cap_net_bind_service=+ep`, which would stop it starting as UID 10001 under `cap_drop: [ALL]`, and :8080 doesn't need
  it. Spec: `webImage.spec.ts`.
- [X] T010 More config-text checks (QA): `no-store` on error answers, `encode` present, `/healthz` answered inline
  (`respond`, no file), and the `CMD` runs `/etc/caddy/Caddyfile`, the path the config is copied to.
- [X] T011 Docs: `docs/deploy.md` §7 notes what the Caddy base image adds that this image doesn't use (`VOLUME /config
  /data` as anonymous volumes, `EXPOSE 80 443 2019` in the metadata), the shutdown grace and the dropped file
  capability.

## Phase 5: QA round 2 (2026-10-22, minor defects)

- [X] T012 Fix T011: `docs/deploy.md` §7 drops the `VOLUME /config /data` bullet. The pinned
  `caddy:2.11.7-alpine@sha256:d8542f…` declares no volumes (`.Config.Volumes` is null in the base and in the built
  image); the `EXPOSE 80 443 2019` note stays.
- [X] T013 Fix T003: the docs no longer say Docker is unavailable and the checks haven't run. `docs/deploy.md` §7
  "Checks against the real image" records the 2026-10-22 run (25/25 read-only, tmpfs `/tmp`, `--cap-drop ALL`, UID
  10001; `caddy validate` / `fmt` clean), and `spec.md`'s assumption says the same. The run examples (`docs/deploy.md`,
  the `Dockerfile` comment, `check-server.mjs` usage, `research.md`) publish host port `127.0.0.1:5714` (the CMS
  block 5710–5719; 8080 belongs to the user) with `--cap-drop ALL`, and show how to run the check in a Node
  container when the host has no Node.
- [X] T014 Fix T004: regenerate `test-plan.md` with real results: both build modes built and run in Docker
  (read-only, tmpfs `/tmp`, `--cap-drop ALL`, host port 5714, cleaned up afterwards), `check-server.mjs` 25/25 for
  each, `caddy validate` / `fmt`, every behaviour row resolved, and the current gate and coverage figures.

## Dependencies

T001 → T002 → T005 → T006 → T003 → T004 → T007 → T008 → T009 → T010 → T011 → T012 → T013 → T014.
