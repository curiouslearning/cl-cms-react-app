# Quickstart: App Management

## Mock mode (no server)

1. `npm run dev`, open the printed address, sign in as **admin**.
2. Choose **Apps**: Feed The Monster is listed (schema 2.0.0, 1 content).
3. Open it: the schema viewer shows `"x-schema-version": "2.0.0"`, the schema address
   `http://localhost:8080/content-schema.json` and "Uploaded as a file" (the seed); **Download schema** saves
   `feed-the-monster-schema-2.0.0.json`. **Reload schema**: "Loaded from the app" with the time (the mock serves the
   seeded schema).
4. In the contents table, filter by **Swahili** (the address gets `?lang=sw`): no contents. Back to **All languages**.
5. **New content** → name "Broken", language English; the Form tab starts from the schema's defaults (one empty
   level) → **Create content**: nothing is sent; the browser lists the problems (e.g. `(document): must have required
   property 'title'`) and shows them on the fields; the closed level counts its problems.
6. Open **English – starter levels**: Form tab, three closed levels; open "Levels 1", change a prompt text; switch to
   **JSON**: the change is there. Type `{` alone and switch back to **Form** → the parser's message, and you stay on
   JSON.
6a. **Apps → New app**: "Demo" at `https://demo.example.org/`, "Load from the app" → saved with schema 2.0.0 loaded
   from `https://demo.example.org/content-schema.json`. "Gone" at `https://gone.invalid/` → the server's "Couldn't load
   the schema …" message; choose "Upload a schema file" to save it anyway.
7. **Launch** on "English – starter levels": a new tab opens at
   `http://localhost:8080/?content=<encoded http://localhost:5173/api/public/contents/50000000-0000-4000-8000-000000000001>`.

### What a launched app can reach in mock mode

The mock lives inside the CMS tab; nothing serves its documents over HTTP. The launch address points at the
configured API (`VITE_API_BASE_URL`, or the CMS's own origin, whose `/api` the dev server proxies to
`CMS_API_PROXY_TARGET`, default `http://localhost:3000`). So in mock mode:

- The app at `http://localhost:8080/` opens, with the correct `content` parameter.
- The seeded English content has the API seed's id (`50000000-0000-4000-8000-000000000001`), so with
  cl-cms-express-api running behind the proxy, the launched app fetches the API's copy of it (the same document).
  Contents created in the mock exist only in the mock: their `GET` fails and the app shows its own error screen.
- To play any content end to end, run the CMS in HTTP mode against cl-cms-express-api and launch from there.

## HTTP mode

`VITE_API_MODE=http` with the API running (see env.README.md). Same steps; the launched app fetches
`<API>/api/public/contents/<id>` (public, CORS `*`).
