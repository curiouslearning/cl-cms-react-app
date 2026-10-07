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

| Setting | Used by | Mock mode | Local HTTP mode | Production (later) |
| ------- | ------- | --------- | --------------- | ------------------ |
| `VITE_API_MODE` | app | `mock` (or unset) | `http` | `http` |
| `VITE_API_BASE_URL` | app | ignored | empty | empty (same origin) or the API origin (separate origins), per decision M1 |
| `CMS_API_PROXY_TARGET` | dev/preview server | ignored | the local API, default `http://localhost:3000` | not used |

## 1. Mock mode (no server)

Nothing to configure: `npm run dev` uses the in-memory mock by default. The sign-in screen offers "Sign in as admin /
user / contributor". `window.cmsMock` in the browser console simulates failures (README → Running it).

## 2. Local HTTP mode against cl-cms-express-api

1. **Run the API.** In `../cl-cms-express-api`: `npm install`, then `npm run dev`. Its defaults are what the CMS needs:
   `PORT=3000`, `DATA_SOURCE=mock` (sample data) and `AUTH_PROVIDER=mock` (sign in by role, no Google). They are in
   `cl-cms-express-api/src/config/env.ts` and its `.env.example`. Check it is up: `curl http://localhost:3000/health`.
2. **Point the CMS at it.** In `.env.local`:

   ```bash
   VITE_API_MODE=http
   VITE_API_BASE_URL=
   # Only if the API is not on port 3000:
   CMS_API_PROXY_TARGET=http://localhost:3000
   ```

   - `VITE_API_BASE_URL` stays **empty**: the browser calls `/api/...` on the CMS's own address, and the Vite dev
     server forwards `/api` and `/health` to `CMS_API_PROXY_TARGET` (decision D4). Same origin means the API's
     `SameSite=Lax` session cookie just works, and no CORS setup is needed.
   - `CMS_API_PROXY_TARGET` is the API's address as seen from your machine: `http://localhost:<PORT>` with the API's
     `PORT`.
3. **Run the CMS.** `npm run dev`, open the printed address (default `http://localhost:5173`). The sign-in screen shows
   the role picker because the API reports `provider: "mock"`. Each role signs in as one of the API's seeded test
   accounts: `admin@curiouslearning.org`, `editor@curiouslearning.org` (role `user`) and
   `contributor@curiouslearning.org` (`cl-cms-express-api/src/features/users/users.fixtures.ts`).
4. **Uploads, icons and previews** go through the same proxy: icons are same-origin images that carry the session
   cookie, and previews are sandboxed capability URLs (`/api/previews/<token>/`) that need no session. The API
   rate-limits each client (429 with a "try again in N s" message); its limits are in its own `.env.example`.

The same works with the production build: `npm run build && npm run preview` (default `http://localhost:4173`) uses
the same proxy.

## 3. Production (later; depends on decision M1)

Decision M1 (open) chooses between:

- **Same origin** (recommended): the CMS's static files and the API are served under one origin, with `/api` routed to
  the API by the reverse proxy or path routing. Set `VITE_API_MODE=http` and leave `VITE_API_BASE_URL` **empty**. The
  API's cookie can stay `SameSite=Lax`.
- **Separate origins**: the CMS at, say, `https://cms.example.org` and the API at `https://cms-api.example.org`. Set
  `VITE_API_BASE_URL=https://cms-api.example.org` (the API's public origin; a trailing slash is ignored). The API must then
  list the CMS origin in its `CORS_ORIGINS`, allow credentials, and send its cookie with `SameSite=None; Secure`.

Either way, the values come from the deployment (whoever owns the hosting: the CMS's public URL and the API's public
URL). They are baked in at build time, so build once per environment (`VITE_API_MODE=http npm run build`), or pass
them in the CI job's environment. `CMS_API_PROXY_TARGET` is not used in production.

If the CMS is served under a sub-path (for example `/cms/`), build with Vite's base option:
`npm run build -- --base=/cms/`. Routing follows it automatically (`import.meta.env.BASE_URL`).

Google sign-in (F-LATER-1) will need no CMS setting: the server reports `provider: "google"` and the sign-in screen
switches to "Sign in with Google". Its OAuth client ID and secret belong to the API's configuration, never here.
