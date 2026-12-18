# Settings for cl-cms-app

The annotated list of settings is [.env.example](.env.example). This guide says where each value comes from in each
way of running the CMS. Copy the example to `.env.local` (git-ignored) and edit it there:

```bash
cp .env.example .env.local
```

> **`VITE_*` values are public.** Vite writes them into the JavaScript bundle, where anyone using the CMS can read
> them. They configure *where* the app talks to; they must never hold a secret. Sign-in is a server session cookie
> (`cl_cms_session`, httpOnly) that the app never reads, so the app needs no credentials of its own.

Values are read when `npm run dev` starts or when `npm run build` runs. Restart or rebuild after changing them.

| Setting | Used by | Mock mode | Local HTTP mode | Test site (`.env.cms-test`) | Prod site (`.env.cms-prod`) |
| ------- | ------- | --------- | --------------- | --------------------------- | --------------------------- |
| `VITE_API_MODE` | app | `mock` (or unset) | `http` | `mock` during the mock phase, then `http` | `http` (enforced) |
| `VITE_API_BASE_URL` | app | only for launch addresses (spec 008) | empty | `https://cms-api-test.curiouslearning.net` | `https://cms-api-next.curiouslearning.net` |
| `CMS_API_PROXY_TARGET` | dev/preview server | ignored | the local API, default `http://localhost:5713` | not used | not used |

## 1. Mock mode (no server)

Nothing to configure: `npm run dev` uses the in-memory mock by default. The sign-in screen offers "Sign in as admin /
user / contributor". `window.cmsMock` in the browser console simulates failures (README → Running it).

To try Google sign-in without Google (spec 010), run `cmsMock.setProvider('firebase')` in the console and reload: the
sign-in screen shows "Sign in with Google", and a fake Google sign-in signs in as the mock's first admin.
`cmsMock.nextGoogleSignIn({ email: 'stranger@example.org' })` tries an account that isn't allowed, and
`cmsMock.nextGoogleSignIn({ failure: 'cancelled' | 'popup-blocked' | 'network' })` tries a failure. The setting lasts
for the tab; `cmsMock.setProvider('mock')` brings the role picker back. The real Google sign-in code is never loaded in
mock mode.

`VITE_API_BASE_URL` still sets where **Launch** points a launched app for its content (Apps, spec 008):
`<VITE_API_BASE_URL>/api/public/contents/<id>`, or the CMS's own address when it is empty, the same address HTTP mode
builds. The mock serves nothing there, so the app can only load the content if a real API with that content answers.

## 2. Local HTTP mode against cl-cms-express-api

1. **Run the API.** In `../cl-cms-express-api`: `npm install`, then `npm run dev`. The CMS expects the API's standalone port **5713** (its default with `PORT` unset; contract §12), and
   `AUTH_PROVIDER=mock` for sign-in by role, or `AUTH_PROVIDER=firebase` with a Firebase project for Google sign-in
   (section 4). For its data, the API runs in one of two modes:
   - `DATA_SOURCE=mock`: in-memory sample data, no database. This is the code default
     (`cl-cms-express-api/src/config/env.ts`).
   - `DATA_SOURCE=postgres`: a local PostgreSQL 16 at `DATABASE_URL` (see "Local Postgres" in the API's
     `env.README.md`).

   The API's `.env.example` sets **postgres** mode. If you copy it without a local Postgres running, the API stops at
   start-up ("cannot reach Postgres"); set `DATA_SOURCE=mock` in its `.env` instead. Check it is up:
   `curl http://localhost:5713/health`.
2. **Point the CMS at it.** In `.env.local`:

   ```bash
   VITE_API_MODE=http
   VITE_API_BASE_URL=
   # Only if the API is not on port 5713:
   CMS_API_PROXY_TARGET=http://localhost:5713
   ```

   - `VITE_API_BASE_URL` stays **empty**: the browser calls `/api/...` on the CMS's own address, and the Vite dev
     server forwards `/api` and `/health` to `CMS_API_PROXY_TARGET` (decision D4). Same origin means the API's
     `SameSite=Lax` session cookie just works, and no CORS setup is needed.
   - `CMS_API_PROXY_TARGET` is the API's address as seen from your machine: `http://localhost:<PORT>` with the API's
     `PORT`.
3. **Run the CMS.** `npm run dev`, open `http://localhost:5712` (fixed: the dev server fails instead of moving when the port is busy). The sign-in screen shows
   the role picker because the API reports `provider: "mock"`. Each role signs in as one of the API's seeded test
   accounts: `admin@curiouslearning.org`, `editor@curiouslearning.org` (role `user`) and
   `contributor@curiouslearning.org` (`cl-cms-express-api/src/features/users/users.fixtures.ts`).
4. **Uploads, icons and previews** go through the same proxy: icons are same-origin images that carry the session
   cookie, and previews are sandboxed capability URLs (`/api/previews/<token>/`) that need no session. The API
   rate-limits each client (429 with a "try again in N s" message); its limits are in its own `.env.example`.

The same works with the production build: `npm run build && npm run preview` (default `http://localhost:4173`) uses
the same proxy.

## 3. Deployed builds: the test and prod sites

The GitHub Actions workflows build the deployed sites from two **committed** settings files, one per environment. They
are in the repo on purpose: none of the values is secret (they all end up in the public bundle), and a change to them
is reviewed like code. CI holds no build settings. The pipeline itself is described in [docs/deploy.md](docs/deploy.md).

| File | Built by | Site | Values |
| ---- | -------- | ---- | ------ |
| [.env.cms-test](.env.cms-test) | `bash scripts/ci/build.sh test` (`vite build --mode cms-test`); the web image's default `BUILD_MODE` | The test VM (cl-cms-infra-tofu), on every merge to `main` | `VITE_API_MODE=http`; `VITE_API_BASE_URL=` **empty**: same origin, through the edge proxy below |
| [.env.cms-prod](.env.cms-prod) | `bash scripts/ci/build.sh prod` (`vite build --mode cms-prod`), checked in CI | None yet: prod is a placeholder that fails closed ([docs/deploy.md](docs/deploy.md)) | `VITE_API_MODE=http`; `VITE_API_BASE_URL=https://cms-api-next.curiouslearning.net` |

- **Same origin (test; spec 010, T020; spec 012).** On the test VM an edge Caddy terminates TLS, sends every `/api/*`
  request to the API container and everything else to the web image (`docker/web/Caddyfile`, which itself answers
  `/api` with a 404 so it can never shadow the API). The app calls `/api/...` on its own address, so:
  - the API's session cookie is first-party and is sent on every call in every browser, with third-party cookies
    blocked or not;
  - previews (`/api/previews/...`) pass the API's `frame-ancestors 'self'` / `X-Frame-Options: SAMEORIGIN`, because
    the page that frames them has the same origin, and keep their trailing slash (the web image never sees them);
  - there is no CORS;
  - the build holds no environment-specific address (`VITE_API_BASE_URL` empty), so one image can be promoted from
    test to prod.

  The web image's caching and security headers apply to its own answers only: API responses keep the API's own
  caching and framing headers. What the edge must do: [docs/deploy.md](docs/deploy.md), "What the edge must do".
- **Separate origins (prod, until it moves to the same layout).** `.env.cms-prod` still points at
  `https://cms-api-next.curiouslearning.net`. That only works because the app and the API are sibling subdomains of
  `curiouslearning.net`, the same *site*; the API must list the app's origin in its `CORS_ORIGINS` (with credentials).
- **What the build script guarantees.** It clears every `VITE_*` shell variable (they would beat the files), refuses
  to build when a `.env.cms-test.local` / `.env.cms-prod.local` override exists, reads the file with Vite's own
  parser (so `KEY = value`, `export`, quotes and comments mean what they mean to Vite), requires both keys in it,
  refuses a `$` expansion in them (the values must be literal),
  and after building reads the
  values baked into the entry script and fails unless they match the committed file. For prod it also fails, before
  and after building, unless the mode is `http`: a mock build can't be deployed to prod. Your own `.env.local` does
  not affect these builds (a mode file wins over it).
- **Trying a deploy build locally**: `bash scripts/ci/build.sh test`, then `npm run preview -- --mode cms-test`. The
  ordinary `npm run build` and `npm run dev` don't read these files.

If the CMS is served under a sub-path (for example `/cms/`), build with Vite's base option:
`npm run build -- --base=/cms/`. Routing follows it automatically (`import.meta.env.BASE_URL`).

## 4. Sign-in: mock, a dedicated Firebase project, or a common Firebase project (spec 010)

Which sign-in the CMS shows is decided by the **API**, not by this app's build: one build serves all three modes, and
switching needs no rebuild and no `VITE_*` setting. On every session check (`GET /api/me`) the API reports its
`provider`, and for Firebase it also sends the project's web settings (`apiKey`, `authDomain`, `projectId`,
`tenantId`). These are public by design: they name the Firebase project, they authorize nothing.

| Mode | API setting | What the sign-in screen shows |
| ---- | ----------- | ----------------------------- |
| **Mock auth** | `AUTH_PROVIDER=mock` | The role picker ("Sign in as admin / user / contributor") and a note that Google sign-in isn't configured |
| **Dedicated Firebase project** (one project just for the CMS) | `AUTH_PROVIDER=firebase` with that project's settings, no tenant | "Sign in with Google" |
| **Common Firebase project** (shared with other apps, the CMS in its own tenant) | `AUTH_PROVIDER=firebase` with the shared project's settings and the CMS tenant | "Sign in with Google", signing in to the tenant |

The API's Firebase settings are listed in `../cl-cms-express-api/env.README.md`.

How Google sign-in works: clicking "Sign in with Google" downloads the Firebase sign-in code (a separate file, never
part of the start-up download), opens Google's account chooser in a popup, and hands the resulting ID token to the
API (`POST /api/session`). The API checks it and its allowlist and sets the usual `cl_cms_session` cookie. Firebase
keeps its own sign-in in memory only, and signing out ends it too, so the next person chooses their own account.

For Google sign-in to open, the Firebase project must list the CMS's address as an **authorized domain**: `localhost`
for local development, and the test and prod sites (the devops Firebase module sets them for test). The browser must
allow pop-ups for the CMS; when it blocks one, the sign-in screen says so.

## 5. The full local run in Docker

The gates (`CI=true npm run verify`: lint, typecheck, the tests with coverage at two workers (on a GitHub runner,
`GITHUB_ACTIONS` gives one fewer than its CPUs, two to four), build and size) run in the gate container, `node:22-bookworm-slim` on the machine's own platform (arm64 on an Apple Silicon Mac), with the
repository mounted and its Linux `node_modules` in a volume of its own, so the host's `node_modules` is left alone:

```sh
docker run --rm --name cl-cms-gates-web-<issue> \
  -v "$PWD":/app -v cl-cms-gates-nm-web<issue>:/app/node_modules \
  -v "$(git rev-parse --git-common-dir)":"$(git rev-parse --git-common-dir)" \
  -w /app -e CI=true node:22-bookworm-slim \
  bash -c 'apt-get update -qq && apt-get install -y -qq --no-install-recommends git >/dev/null &&
    git config --global --add safe.directory "*" && npm ci && npm run verify'
docker volume rm cl-cms-gates-nm-web<issue>
```

- **git.** The slim image has no `git`, which the spec-documents tests (`src/build/specsScript.spec.ts`,
  `specDocsConfig.spec.ts`; Git Issue #137) and `npm run specs:stamp` and `specs:check` run; hence `apt-get install
  git`. Without it they stop with "the gate container needs git: …", pointing here.
- **A worktree.** Every work branch is a git worktree, whose `.git` file points into the main repository's `.git`,
  outside the mount, so git in the container sees no repository; as root, git may also refuse the mounted repository
  as "dubious ownership". The spec-documents script then stops with "not in a git repository as git sees it …". The
  third `-v` mounts the main repository's `.git` at the same path, and `safe.directory` trusts the mount.
  (`git rev-parse --git-common-dir` gives an absolute path from a worktree; from the main checkout leave out that
  mount.)

This is the full local run. A branch does not need it: each commit runs fast mode, and CI on the pull request is the
branch's full run (constitution, "Development Workflow & Quality Gates"). It is used for the release check (once on
`develop`, when the release pull request opens) and when a person asks for full local mode. It is a heavy job: at
most two run on the machine at once. Its container is named `cl-cms-gates-web-<issue>` (`<issue>` the release's or the
branch's issue); the heavy jobs running are the `cl-cms-gates-web-*` containers and the API's `cl-cms-gates-pg-*` ones
in `docker ps --format '{{.Names}}'`, and a new one waits while two are up. Documents-only work never waits.
