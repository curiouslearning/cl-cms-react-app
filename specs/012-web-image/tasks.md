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

- [ ] T003 Docs: `docs/deploy.md` "The web image" (build, run locally, what it expects from the edge, checks) and a
  CHANGELOG entry (the image, the two base images). (FR-009)
- [ ] T004 Generate `specs/012-web-image/test-plan.md` (traceability, the binary check's output, gates, what only
  `docker build` proves).

## Dependencies

T001 → T002 → T005 → T006 → T003 → T004.
