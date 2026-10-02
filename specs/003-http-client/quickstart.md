# Quickstart: HTTP Client for the CMS API

## Against a local cl-express-api

1. In `cl-express-api`: `npm run dev`. Its defaults are `PORT=3000`, `DATA_SOURCE=mock` and `AUTH_PROVIDER=mock`
   (`src/config/env.ts`), which is what this guide needs.
2. In `cl-cms-app`: `cp .env.example .env.local`, set `VITE_API_MODE=http`, leave `VITE_API_BASE_URL` empty (the dev
   proxy forwards `/api` and `/health` to `CMS_API_PROXY_TARGET`, default `http://localhost:3000`).
3. `npm run dev`, open the printed address. The sign-in screen shows the role picker (the API reports
   `provider: 'mock'`). Choose a role.
4. Check each section: Languages (add, edit, delete), Inventory (promote, demote, notes, orientation), Manifests
   (open, edit, save, validate), Upload (slug reservation only), Publish (rebuild, publish), MCP tokens, User
   Management (admin).
5. Expected stubs: uploads and the preview say "not implemented yet"; icons show the play glyph.
6. Stop the API and reload: "Can't reach the CMS server" appears; start it and press Retry.

## Automated

`npm run verify`. The contract specs are `src/shared/api/http/*.spec.ts`.

See [env.README.md](../../env.README.md) for every setting.
