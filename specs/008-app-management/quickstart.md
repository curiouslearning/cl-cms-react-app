# Quickstart: App Management

## Mock mode (no server)

1. `npm run dev`, open the printed address, sign in as **admin**.
2. Choose **Apps**: Feed The Monster is listed (schema 1.0.0, 1 content).
3. Open it: the schema viewer shows `"x-schema-version": "1.0.0"`; **Download schema** saves
   `feed-the-monster-schema-1.0.0.json`.
4. In the contents table, filter by **Swahili** (the address gets `?lang=sw`): no contents. Back to **All languages**.
5. **New content** → name "Broken", language English, document `{}` → **Create content**: the form lists the mock's
   problems, e.g. `(document): must have required property 'title'`.
6. Type `{` alone → the form says the text isn't valid JSON, and nothing is sent.
7. **Launch** on "English – starter levels": a new tab opens at
   `http://localhost:8080/?content=<encoded http://localhost:5173/api/public/contents/ac-ftm-en-starter>`.

### What a launched app can reach in mock mode

The mock lives inside the CMS tab; nothing serves its documents over HTTP. The launch address points at the
configured API (`VITE_API_BASE_URL`, or the CMS's own origin, whose `/api` the dev server proxies to
`CMS_API_PROXY_TARGET`, default `http://localhost:3000`). So in mock mode:

- The app at `http://localhost:8080/` opens, with the correct `content` parameter.
- Its `GET` of the document fails (no API running, or the real API has no content with the mock's id
  `ac-ftm-en-starter`), and the app shows its own error screen.
- To play a content end to end, run the CMS in HTTP mode against cl-cms-express-api (its seed has the same app and
  content, with its own ids) and launch from there.

## HTTP mode

`VITE_API_MODE=http` with the API running (see env.README.md). Same steps; the launched app fetches
`<API>/api/public/contents/<id>` (public, CORS `*`).
