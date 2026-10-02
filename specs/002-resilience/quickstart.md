# Quickstart: CMS Resilience

Run `npm run dev` (mock mode) and open the printed address. `window.cmsMock` is available in the browser console.

| To see | Do |
| ------ | -- |
| Server unavailable at start-up (US1) | The session is checked once, at page load, and the mock's state resets on reload, so the console can't set this up. Run `VITE_API_MODE=http npm run dev` instead: the HTTP client is still a placeholder, so the session check fails and the "Can't reach the CMS server" screen appears with the placeholder's message. The automated specs cover the mock path (`setOffline(true)` before render, then `setOffline(false)` and Retry). |
| A section can't reach the server (US1-7) | Signed in: `cmsMock.setOffline(true)`, then open another section. It shows the connection message; you stay signed in. |
| Sign-out fails (US3) | `cmsMock.failNextNetwork()`, then press Sign out. A "Couldn't sign out: …" toast appears and you stay signed in. |
| A section's code can't be downloaded (US2) | Run `npm run build && npm run preview`, open the CMS, delete one `dist/assets/<section>-*.js` file, then open that section. |
| Keyboard-only flows (US4) | Covered by `src/app/App.spec.tsx` → "Keyboard-only main flows". By hand: use only Tab, Shift+Tab, Enter, Space and Escape. |

Automated checks: `npm run verify`; coverage with `npm run test:coverage`.
