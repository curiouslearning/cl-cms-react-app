# Quickstart: CMS Frontend Migration

## Prerequisites

- Node 22.22+ and `npm ci`

## Run against the mock (default)

```bash
npm run dev
```

1. Open the printed URL. You land on **/sign-in**. The mock offers "Sign in as admin / user / contributor". The
   chosen role survives reloads (the mock data does not).
2. Sign in as **admin**. Languages is shown at `/languages`, the nav lists all seven sections, and the delivery banner
   reads "Not yet current on PUBLIC".
3. Go to **Inventory**, promote a development item and demote a production engine. The cascade list appears before the
   second confirmation.
4. Go to **Manifests**, open the `sw` language manifest, and tick a row. It saves straight away, and the address is
   `/manifests/<id>`. Reload, and the same editor opens (with the seed data again: mock changes reset on reload).
5. Go to **Publish**, choose "Publish to PUBLIC bucket", and watch the banner turn "Current on PUBLIC" after about 3 s.
6. Sign out, then sign in as **contributor**. User Management is gone, `/users` shows "not authorized", and edit
   actions are hidden.
7. In the dev tools console, run `cmsMock.expireSession()`, then click anything. You return to sign-in with the
   session-expired notice. `cmsMock.failNext('Boom')` makes the next call fail with a "Boom" toast.

## Run against the real server (once the HTTP client lands)

```bash
VITE_API_MODE=http VITE_API_BASE_URL=http://localhost:5000 npm run dev
```

See [contracts/cms-api.md](./contracts/cms-api.md).

## Automated validation

```bash
npm run verify
```

All spec files pass. See [test-plan.md](./test-plan.md) for the acceptance-criterion → test traceability.
