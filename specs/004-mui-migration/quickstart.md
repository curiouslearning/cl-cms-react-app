# Quickstart: MUI Migration

## By hand

1. `npm install`, then `npm run dev` and open the printed address (mock mode needs no backend).
2. Sign in as each role (admin, user, contributor) and visit every section: Languages, Inventory, Manifests, Upload,
   Publish, MCP tokens, User Management (admin). Screens, texts and actions match spec 001; the look is MUI.
3. Switch the operating system between light and dark: the CMS follows it without a reload.
4. Keyboard only: Tab through a page and check the focus ring is visible on every control; open and close the notes,
   confirmation, token and preview dialogs with the keyboard and check focus returns to the opener; while Sign out or
   Retry is working, focus stays on the button.
5. Trigger a toast (for example save version notes): a screen reader announces it politely.

## Automated

- `npm run verify`: lint, typecheck, tests (including `src/app/a11y.spec.tsx`, the axe checks, and
  `src/app/theme.spec.tsx`, the contrast checks) and build.
- `npm run size` builds and sums Vite's gzip sizes of the entry and its static imports: at most 150 kB.
- `npm run test:coverage` for the coverage figures in `test-plan.md`.
