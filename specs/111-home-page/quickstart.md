# Quickstart: check the Home page

1. `npm ci`, then `npm run dev` (mock data, port from `vite.config.ts`, or `-- --port <free port>`).
2. Sign in with any role: Home opens at `/`, "Home" is the first, current menu item and the breadcrumb reads "Home".
3. Check the four counts, the "Needs attention" list (the mock seed has apps with problems and a pending publish),
   the Publish card and the readiness table; follow each link.
4. `window.cmsMock.failNext('Boom')`, then reload Home: the reason and "Try again" show; "Try again" loads it.
5. Switch Appearance to Dark and check the page reads well.
6. Tests: `npx jest src/features/home src/shared/api/http/home.spec.ts src/shared/api/mock/home.spec.ts --maxWorkers=2`;
   the whole gate: `CI=true npm run verify`.
