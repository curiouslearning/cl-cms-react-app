# Test Plan: Link a schema app to its engine

**Feature**: `specs/053-engine-schema-link/` | **Branch**: `053-engine-schema-link` | **Date**: 2026-12-11
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: every role sees an app's engine (Game library column, app page card).
- US2: an admin links an unlinked app to a free engine; refusals (taken meanwhile, unknown engine), load failure,
  no engines.
- US3: an admin moves or unlinks the link after a confirmation.
- The client (`engineSlug` decode, `PATCH` body, `engineLinkedOf`) and the mock's link rules.

### Out of scope

- Linking on the New app form, `GET /api/engines/{slug}/schema` (not used), and the issue's other parts (new
  reference kinds, schema on upload, AI pre-fill): not built here (spec, Scope).
- The real API: the mock follows its spec 040 rules; nothing here runs against a server.

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event + jest-axe | `src/features/apps/components/EngineLinkCard.spec.tsx`, `AppListPage.spec.tsx` |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/apps/model/engineLink.spec.ts`     |
| API client and mock        | Jest over `fakeFetch` and the mock              | `src/shared/api/http/apps.spec.ts`, `schemaErrors.spec.ts`, `mock/apps.spec.ts` |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build                      | Vite production build, size gate                | `npm run build`, `npm run size`                  |
| Manual / exploratory       | Browser (see §5)                                | n/a                                              |

**Environments**: Node 22, jsdom (automated, macOS). Manual: not run (§5).

## 3. Traceability Matrix

All in `src/features/apps/components/EngineLinkCard.spec.tsx` (target `EngineLinkCard.tsx`) unless named.

| Story | Acceptance criterion | Spec file → test name | Status |
| ----- | -------------------- | --------------------- | ------ |
| US1-1 | List shows the engine slug, or "Not linked" | `AppListPage.spec.tsx` → "shows each app's engine, or "Not linked" (spec 053, US1 scenario 1)" | ✅ Pass |
| US1-2 | App page card names the linked engine | "tells a %s which engine the app holds the schema of, with no controls (scenario 2)" (user, contributor) | ✅ Pass |
| US1-3 | Not linked: says an admin links it, no controls | "tells a %s that an unlinked app is linked by an admin, with no controls (scenario 3)" (user, contributor) | ✅ Pass |
| US2-1 | First link saves without asking, toast, card updates | "links an unlinked app without asking, toasts and shows the link (scenario 1)" (with axe) | ✅ Pass |
| US2-2 | An engine another app holds is marked and cannot be picked | "lists an engine another app holds with that app's name, and it cannot be picked (scenario 2)"; `engineLink.spec.ts` → "lists every engine as "<title> (<slug>)", with the other app holding it" | ✅ Pass |
| US2-3 | Taken meanwhile: names the app with a link, nothing changes, picker reloads | "says which app took the engine meanwhile, with a link to it, and reloads the picker (scenario 3)" | ✅ Pass |
| US2-4 | Other refusal: the server's message, nothing changes | "shows any other refusal as the server's message, changing nothing (scenario 4)" | ✅ Pass |
| US2-5 | Engines fail to load: message with retry, link still shown | "says when the engines cannot be loaded, with a retry, and still shows the link (scenario 5)" | ✅ Pass |
| US3-1 | Move asks first; cancel changes nothing | "moves the link to another engine after a confirmation (scenario 1)" (with axe on the dialog); "changes nothing when the move is cancelled (scenario 1)" | ✅ Pass |
| US3-2 | Unlink asks first; the engine is free again | "unlinks after a confirmation, and the engine is free again (scenario 2)" | ✅ Pass |
| US3-3 | No save while the pick is the current link, with its reason | "offers no save while the pick is the current link (scenario 3)" | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| No engine uploaded | "says there is nothing to link to while no engine is uploaded" | ✅ |
| Save in progress: "Saving…", picker locked, one request | "says "Saving…", locks the picker and sends one request however often Save is pressed (edge case)" | ✅ |
| Older API without `engineSlug` | `http/apps.spec.ts` → "reads the engine link of every app, and an answer without it as not linked (spec 053)" | ✅ |
| `PATCH` sends only `engineSlug`, `null` unlinks | `http/apps.spec.ts` → "links, moves and unlinks the engine with PATCH /api/apps/{id} {engineSlug}, sending nothing else (spec 053)" | ✅ |
| 409 details with null app | `schemaErrors.spec.ts` → "tolerates null or missing app details, and answers null for anything else" | ✅ |
| Mock: re-link no-op, trim, move, unlink, schema versions stay | `mock/apps.spec.ts` → "links, moves and unlinks an app, trimming the slug and changing nothing else" | ✅ |
| Mock: held engine 409, unknown/empty 400, delete frees, admins only, engine before name, 64-character cap, no-op keeps `updatedAt` | `mock/apps.spec.ts`, block "mock apps: the engine link (spec 053; API spec 040)" | ✅ |
| Schema versions and contents never move | Mock test above (versions unchanged); the API owns the rule | ✅ |

## 5. Manual & Exploratory Checklist

Not run for this branch (agent work; no browser session). For the reviewer, steps in [quickstart.md](quickstart.md):

- [ ] Keyboard-only: the Engine select, "Save engine", the confirmation and "Open <app>" are reachable and operable
- [ ] Screen reader announces the select's label, the disabled reason, the toast and the refusal alert
- [ ] Colour contrast in light and dark (only theme colours are used)
- [ ] Layout at 360px, 768px and 1280px
- [ ] Against a real API at spec 040: link, move, unlink, and the 409 from a second browser

## 6. Results

### Latest gates (the steps of `npm run verify`, run one after another at `35583dc`)

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint, no findings |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅ 246/246 suites, 5302/5302 tests | `npx jest --coverage --maxWorkers=2` (capped to keep the machine's load low) |
| build       | ✅      | `tsc -b && vite build` |
| size        | ✅ 138.03 kB gzip start-up JS (budget 150 kB) | |

An earlier uncapped `npm run verify` at `5517305`, run while other agents loaded the machine, failed with 82 timeouts in
32 suites (none in the files this feature touches); the capped run above passed every suite.

### Coverage (same run)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| All files | 91.1% | 83.5% | 92.64% | 93.09% |
| `src/features/apps/components/EngineLinkCard.tsx` | 96.77% | 93.22% | 100% | 96.49% |
| `src/features/apps/model/engineLink.ts` | 100% | 91.66% | 100% | 100% |

## 7. Known Gaps & Risks

- The web's fixtures and mock follow the API's spec 040 by hand; nothing compares them with `docs/openapi.yaml`.
- The 409 race path with `appId`/`appName` null (API: a link taken between check and write) shows "another app" with
  no link; covered by the reader's test, not by a card test.
- Manual checks (§5) are not done.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Claude (agent) for George Dzavashvili | 2026-12-11 | Ready for review |
| QA        | Independent reviewer agent | 2026-12-11 | Pass; its findings fixed in T013 to T015 |
| Reviewer  |      |      |          |
