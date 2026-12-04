# Quickstart: Language page with an Apps tab

## In the mock (no API)

1. `npm run dev`, sign in as an editor (role picker: user or admin).
2. Languages → select a language's name: `/languages/<code>` opens on the Apps tab.
3. Turn an app off (greyed, "Off"), Remove it (confirm), Re-add it from "Removed".
4. "Edit title": type, Enter; clear and Enter for the default; Reset.
5. Move up / Move down, or drag a row onto another: one `PUT …/apps/order` per move.
6. In the console, `cmsMock.failNext('Boom')` then a change: the change is undone and "Boom" is shown.
7. Sign in as a contributor: the list has no controls.

## Against the API

With `VITE_API_BASE_URL` pointing at an API with CLT-213 (test: https://35-188-149-126.sslip.io), the same steps; the
network panel shows the five routes of [contracts/language-apps-api.md](contracts/language-apps-api.md).

## Checks

`npm run verify` (lint, typecheck, test, build, size).
