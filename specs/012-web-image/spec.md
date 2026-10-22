# Feature Specification: Web image (the SPA as a container)

**Feature Branch**: `012-web-image` (from `010-firebase-auth` at 4a20fd2)

**Created**: 2026-10-21

**Status**: Draft

**Input**: Orchestrator task (the user changed direction for the test environment). The CMS runs self-contained on one
Compute Engine VM with Docker Compose in `cl-cms-test`: an edge Caddy (TLS for an `sslip.io` host; `/api/*` → the API
container; everything else → the web container), the SPA, the API and Postgres. This feature is the **web container
image**. Firebase Hosting isn't used for this; `firebase.json` stays as it is.

## Clarifications

### Session 2026-10-21 (settled from the orchestrator's contract; no human questions were needed)

- Q: What does the image build? → A: The SPA, in the same-origin HTTP mode (`.env.cms-test`: `VITE_API_MODE=http`, an
  empty `VITE_API_BASE_URL`), chosen by a build argument that defaults to `cms-test`. No runtime configuration: the API
  sends the Firebase settings, and the app calls `/api/...` on its own origin.
- Q: How does it serve? → A: As `firebase.json` does today: every non-asset path gets the app's `index.html`; a missing
  file under `/assets/` is a 404; hashed assets are cached for a long time and immutable; `index.html` and other pages
  are `no-cache`; the same security headers. It never serves `/api` (the edge proxies it; a request that reaches the
  web container anyway gets 404). `/healthz` answers 200.
- Q: Port and user? → A: Plain HTTP on 8080, as a non-root user. TLS is the edge's job.
- Q: The trailing-slash redirect that `firebase.json` has? → A: Not mirrored. Each path is served as requested; the app's
  routes work with or without a trailing slash.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The edge serves the CMS from the web container (Priority: P1)

The operator runs the web image behind the edge proxy. Visitors open any CMS address, including deep links, and get the
app; the app's files load and are cached well; the API is reached through the edge on the same origin.

**Independent Test**: start the server with a built site and request a page, a deep link, an asset, a missing asset,
an `/api` path and `/healthz`.

**Acceptance Scenarios**:

1. **Given** the container runs, **When** `/` or a deep link such as `/languages` or `/apps/x/contents/y/` is
   requested, **Then** it answers 200 with the app's `index.html`, `Cache-Control: no-cache` and the security headers.
2. **Given** a hashed file exists under `/assets/`, **When** it is requested, **Then** it answers 200 with
   `Cache-Control: public, max-age=31536000, immutable`.
3. **Given** a file under `/assets/` doesn't exist, **When** it is requested, **Then** it answers 404 (never
   `index.html`) and the 404 isn't cached as immutable.
4. **Given** any `/api` or `/api/...` request reaches the container, **When** it is answered, **Then** it is a 404 that
   is not cached, and never the app.
5. **Given** the container runs, **When** `/healthz` is requested, **Then** it answers 200, not cached.
6. **Given** another file of the site (for example `/favicon.svg`), **When** it is requested, **Then** it is served
   with `no-cache`.

### User Story 2 - Build the image reproducibly (Priority: P1)

The pipeline (Cloud Build now, CI later) builds the image from the repository with no secrets and no runtime settings.

**Acceptance Scenarios**:

1. **Given** the repository, **When** the image is built with no build arguments, **Then** it holds the `cms-test` build
   (`http` mode, same origin).
2. **Given** a build argument naming another settings mode, **When** the image is built, **Then** that mode's settings
   are used.
3. **Given** the Dockerfile, **When** it is read, **Then** both base images are pinned by digest, the build uses the
   lockfile (`npm ci`), the server runs as a non-root user on port 8080, and a health check calls `/healthz`.
4. **Given** local files (`.env.local`, `node_modules`, `dist`), **When** the image is built, **Then** none of them is
   sent to the build.

### Edge Cases

- `/api` exactly, and `/apiary` (not an API path: served as an app route).
- A deep link with a trailing slash.
- An asset request for a directory (`/assets/`).
- The server keeps no state and needs no writable volume (its config and data directories point at `/tmp`).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The image MUST serve the SPA's build on HTTP port 8080 as a non-root user.
- **FR-002**: Non-asset paths MUST be answered with `index.html` (the app's routes); `/assets/**` MUST be served only
  from files, with a missing file answering 404.
- **FR-003**: Existing files under `/assets/` MUST be sent with `Cache-Control: public, max-age=31536000, immutable`;
  everything else the site serves MUST be `no-cache`; error answers MUST NOT be cacheable as assets.
- **FR-004**: Every answer MUST carry the security headers `firebase.json` sets for pages (`X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`).
- **FR-005**: `/api` and `/api/**` MUST answer 404 and never the app.
- **FR-006**: `/healthz` MUST answer 200 without touching the site files.
- **FR-007**: The settings mode MUST be a build argument defaulting to `cms-test`; the image MUST need no secrets and no
  runtime configuration.
- **FR-008**: Base images MUST be pinned by digest; the build MUST use the lockfile; the build context MUST be limited
  to what the build needs.
- **FR-009**: Docs MUST say how to build and run the image and what it expects from the edge.

## Success Criteria *(mandatory)*

- **SC-001**: Every serving behaviour in US1 is checked against the real server binary with a built site.
- **SC-002**: The same image works for any host name the edge serves (nothing environment-specific baked in).
- **SC-003**: The five quality gates stay green and the start-up bundle is unchanged.

## Assumptions

- The edge proxy terminates TLS, routes `/api/*` to the API container and the rest to this one on port 8080, and sets
  HSTS if wanted.
- The behaviour checks run against the real image in Docker (`check-server.mjs --url`), not in the gates: the gates
  check the config text. QA ran them on 2026-10-22 (Docker in WSL): 25/25 with the container read-only, a tmpfs
  `/tmp`, `--cap-drop ALL` and UID 10001; `caddy validate` and `caddy fmt` clean (test-plan.md §5).
