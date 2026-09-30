# Research: CMS Frontend Migration

Source studied: `Curious-Learning-Deploy/server/adminUi.ts` (the whole page, about 1,800 lines) plus the endpoint
shapes in `server/routes.ts`, `server/auth.ts`, `shared/schema.ts`, `server/contentStore.ts`,
`server/manifestStore.ts`, `server/staticPublisher.ts` and `server/mcpTokens.ts`.

## R1. Router: React Router 7, data-router (library) mode

- **Decision**: `react-router@7.18.x` with `createBrowserRouter` + `RouterProvider`. Routes are defined once in
  `src/app/routes.tsx` and reused by `createMemoryRouter` in tests. Guards are layout routes (`RequireSession`,
  `RequireRole`) that render an `<Outlet>` or a fallback.
- **Rationale**: the user chose it. Nested layouts fit the shell (header, nav, banner, outlet). `NavLink` gives
  `aria-current="page"` for free, and the memory router keeps tests fast and deterministic.
- **Alternatives**: v8.4 is the newest major (released 2026-09-15), but the user asked for v7, and 7.18.4 still gets
  patches, so upgrading is a follow-up. Framework mode (file routes, SSR) is overkill for a static SPA. TanStack Router
  was rejected by the user. DIY would mean hand-rolling nested layouts, params and history.
- **Note**: we use no loaders and actions. Data loads in components through `useAsync`, so pages stay independent of
  the router API and are easy to test in isolation.

## R2. The data seam: one `CmsApi` contract, picked at startup

- **Decision**: `src/shared/api/CmsApi.ts` defines a namespaced interface (`session`, `languages`, `content`, `slugs`,
  `uploads`, `manifests`, `publish`, `tokens`, `users`). Its methods return domain values; envelopes like
  `{items: …}` are unwrapped. `createApi({ mode })` returns the mock or the HTTP implementation, and `main.tsx` passes
  it to `<App api={…}>`. The mode comes from `VITE_API_MODE` (`mock` by default, or `http`).
- **Rationale**: FR-005 and FR-007 (swap with no page changes) and SC-003. Pages only see `useApi()`. The HTTP agent
  implements `CmsApi` in `src/shared/api/http/` and touches nothing else.
- **Alternatives**: Mock Service Worker, which intercepts `fetch` so the real client runs against fake routes. It
  couples the mock to the HTTP client the other agent hasn't written yet, and it adds a dependency. Per-feature API
  interfaces: rejected, see plan Complexity Tracking.

## R3. Session expiry is handled once, centrally

- **Decision**: implementations throw `SessionExpiredError` (the HTTP layer does this on a 401). `ApiProvider` wraps
  every namespace in a small `Proxy`, `withSessionGuard`, that notifies listeners when a call rejects with
  `SessionExpiredError`. `SessionProvider` listens, clears the user and sets `expired: true`. The router guard then
  shows the sign-in screen with the notice.
- **Rationale**: mirrors `showSessionExpired()` in the old page, with no per-call-site handling (spec edge case 1).

## R4. Data loading: `useAsync` instead of a data library

- **Decision**: `useAsync(fn, deps)` returns `{ state: 'loading' | 'error' | 'ready', data, error, reload }` as a
  discriminated union. Mutations call the API and then `reload()`, as the old page does.
- **Rationale**: Constitution VII (no data-fetching layer until one is needed). The page has no cache-sharing needs
  beyond reloading after a mutation.
- **Alternatives**: TanStack Query would mean a dependency plus a cache model for a handful of screens.

## R5. Notifications and confirmations

- **Decision**: a DIY `ToastProvider` with a `role="status"` `aria-live="polite"` region. Messages stay for 2.6 s, as
  in the old page. `ConfirmProvider` offers `confirm({ title, description, confirmLabel, destructive })`, which returns
  `Promise<boolean>` and is built on the shadcn AlertDialog. The double confirmation for development content is two
  `confirm` calls in a row.
- **Rationale**: this replaces `window.confirm`/`prompt`, which can't be tested or styled. The async API keeps call
  sites as linear as the original code.
- **Alternatives**: `sonner` (the shadcn default toaster) adds a dependency for about 40 lines of our own code.

## R6. Mock backend

- **Decision**: `createMockApi({ delayMs, now, seed })` returns `{ api, controls }`.
  - **State**: an in-memory database (`db.ts`) cloned from `seed.ts`. The seed has 4 engines (one with a core level),
    2 cores, 5 languages, about 25 inventory items across channels, 4 manifests including the protected
    `all-development`, 4 allowed users (one per role plus one more), tokens for several owners, and a delivery status.
  - **Behaviour**: it reproduces the server rules the UI relies on.
    - Uploads land in development, and versions auto-increment.
    - Demoting cascades to dependants: an engine takes its production core and lang packs with it, a core takes its
      lang packs.
    - A language can't be deleted while it has content.
    - Manifest validation reports problems: missing packs, a pinned version that isn't stored, and development packs.
    - The protected manifest can't be edited or deleted.
    - Contributors can't use edit actions, and can't request an `edit` token.
    - Slugs must match `^[a-z0-9][a-z0-9-]*$` and must be unique.
    - Every mutation bumps the CMS revision. Publishing brings the PUBLIC revision up to it after `publishMs`.
  - **`controls`**: `failNext(message)`, `expireSession()`, `signInAs(role)` and `reset()`. In dev mode these are exposed
    as `window.cmsMock`, for manual QA.
  - **Delay**: `delayMs` is 250 in dev, so loading states show, and 0 in tests.
- **Rationale**: FR-006 and FR-008. Tests exercise real behavior through the same contract.

## R7. Preview dialog in mock mode

- **Decision**: `content.previewInfo(id)` returns `{ title, channel, orientation, entryUrl }`. The mock points
  `entryUrl` at `public/mock-preview.html`, which posts `{ type: 'cr-preview-log', level, msg }` messages to its parent
  (a boot line, a "ready" line, then a warn and a log). The HTTP implementation builds `/api/preview/:id/<entryQuery>`
  and runs the old page's pre-flight fetch.
- **Rationale**: the dialog's status machine (Waiting → Booting → Running / Error, and a 25 s watchdog) lives in
  `features/preview/model/previewLog.ts` as a pure reducer, so it can be tested without an iframe.

## R8. Visual design

- **Decision**: shadcn/ui new-york style with the existing theme tokens. Three semantic tokens are added: `--success`
  (production), `--warning` (development) and `--destructive`, which already exists. Layout: a top header, a 200 px
  sticky side nav that wraps into a row below `md`, and a main column up to `max-w-5xl`.
- **Rationale**: Constitution V. The spec keeps labels and messages but not the old pixel design.

## R9. Old-page quirks handled deliberately

- The old status banner read `s.delivery || s.reconciliation || s.rebuild`, but the server only sends `rebuild` and
  `publish`. The contract models `rebuild` and `publish` only.
- Route handlers send errors as `{error}` and the global Express handler sends `{message}`. The HTTP implementation
  must read both. This is noted in the contract.
- `prompt()` for version notes becomes a dialog with a textarea.
- Contributor uploads of an existing engine must not send engine metadata (a 403 otherwise). The upload form keeps
  that rule in `features/upload/model/uploadRules.ts`, and the mock enforces it too.
