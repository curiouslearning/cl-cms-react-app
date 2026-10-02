# Research: CMS Resilience

## R1. Where the route error boundaries go

- **Decision**: two `errorElement`s. A pathless route with `errorElement: <RouteErrorPage variant="section" />` wraps
  every section route inside `AppLayout`. A pathless root route with `errorElement: <RouteErrorPage variant="page" />`
  wraps the sign-in and session routes.
- **Rationale**: a pathless route with no `element` renders an `<Outlet>`, so the section boundary sits inside the
  layout's `<Suspense>`. The header, nav and delivery banner keep working while one section fails, and choosing
  another section is an ordinary navigation that clears the error. The root boundary replaces React Router's
  developer error screen for failures in the layout, guards or sign-in page.
- **Verified**: a throwaway spec (deleted, not committed) confirmed with React Router 7.18 in jsdom that a render
  crash and a rejected `React.lazy` import are both caught by the inner boundary with the shell still rendered.
- **Alternatives considered**: a custom class `ErrorBoundary` around `<Outlet>` (duplicates what the router provides,
  and doesn't reset on navigation by itself); an `errorElement` on every section route (repetitive, easy to miss for
  a new route).

## R2. Telling a failed code download apart from a crash

- **Decision**: `isChunkLoadError(error)` matches the messages browsers and Vite use for a failed dynamic import:
  "Failed to fetch dynamically imported module" (Chromium), "error loading dynamically imported module" (Firefox),
  "Importing a module script failed" (Safari), "Unable to preload CSS" (Vite), and the `ChunkLoadError` name. The
  matching is case-insensitive.
- **Rationale**: there is no standard error type for a failed `import()`; it is a `TypeError` with an
  engine-specific message. The usual cause is a release that replaced hashed files, or a dropped connection.
- **Why "Reload page" and no "Try again" for chunks**: `React.lazy` caches the rejected promise, so rendering again
  in place fails the same way. A reload fetches the current `index.html` and chunk names.

## R3. How "Try again" resets a section error

- **Decision**: navigate to the current location (`pathname + search + hash`) with `replace: true`.
- **Rationale**: the router stores the render error in its state and clears it when a navigation completes. A
  same-location replace navigation re-renders the route without adding a history entry or reloading the page.
  Verified in the throwaway spec (R1).
- **Alternatives considered**: `useRevalidator().revalidate()` (no loaders, so its effect on errors is less
  obvious); remounting with a `key` (the router error state would remain).

## R4. Classifying session-check failures

- **Decision**: in `SessionProvider`, a resolved session with `user: null` → signed out; a `SessionExpiredError`
  (401) → signed out, without the expired notice; anything else (including `NetworkError`, a 5xx `ApiError`, other
  `ApiError`s and non-error values) → `unavailable` with `errorMessage(error)`.
- **Rationale**: only a definite answer from the server can say "nobody is signed in". Anything else would send the
  person to a sign-in that cannot work. Treating unexpected 4xx answers as unavailable is the safer default (spec
  §Clarifications).
- **Note**: the session guard (`withSessionGuard`) also notifies session expiry for a 401 at start-up, which would set
  `expired: true`. The provider's own failure handler runs afterwards and sets the start-up result, so the notice is
  not shown for a first visit.

## R5. Keyboard-only checks without a new dependency

- **Decision**: use `userEvent.setup()` with `user.tab()` / `user.tab({ shift: true })` / `user.keyboard('{Enter}')`
  etc. A helper `tabTo(user, element)` presses Tab until the element has focus, and fails with a clear message if it
  isn't reached within a limit. Text is typed with `user.keyboard(...)` into the focused field (not `user.type`,
  which clicks first).
- **Rationale**: user-event moves focus through the real tab order of the jsdom document (respecting `tabindex`,
  `disabled` and hidden elements), and Radix dialogs manage focus in jsdom. That is enough to prove each flow can be
  done without a pointer.
- **Limits**: jsdom has no layout, so it can't prove visible focus styles or that the focused element is on screen;
  it doesn't run a screen reader. Those stay on the manual checklist. File inputs are excluded (the OS chooser).
- **Alternatives considered**: Playwright (a real browser, but a new dev dependency and toolchain; not necessary for
  this scope); `jest-axe` (checks static a11y rules, not keyboard paths).

## R6. Simulating an unreachable server in the mock

- **Decision**: `MockRuntime` gets a one-shot `failNextNetwork()` and a persistent `setOffline(boolean)`. Both make
  `call()` reject with `NetworkError` before any session check. `MockControls` exposes both, so they are also
  available as `window.cmsMock` in dev.
- **Rationale**: the one-shot form covers single failures (sign-out); the persistent form covers "server down, then
  back" (Retry). The real client (spec 003) maps a `fetch` rejection to the same error, so pages see the same thing.

## R7. Sign-out failure feedback

- **Decision**: `AppLayout` awaits `signOut()` and on failure shows `toast.show("Couldn't sign out: " + message,
  'error')`, unless the error is a `SessionExpiredError` (the session guard already returns the person to sign-in).
- **Rationale**: the toast region is an `aria-live` status region, so the message is announced; the person stays on
  the page and can press Sign out again.
