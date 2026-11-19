# Test Plan: Language pack upload requires the app icon

**Feature**: `specs/019-lang-pack-icon-required/` | **Branch**: `feature/019-lang-pack-icon-required` | **Date**: 2026-11-19
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).
> Jira: [CLT-238](https://curiouslearning.atlassian.net/browse/CLT-238).

## 1. Scope

### In scope

- US1: the language pack card's title, label and hint; refusing an upload without an icon or with one over 2 MB;
  uploading with an icon as before; showing a server refusal.
- US2: `LanguagePackUpload.icon` is required (`File`) for every caller of the upload client.

### Out of scope

- API behavior (CLT-206, already merged and tested in cl-cms-express-api).
- Engine and core uploads (unchanged; their existing tests stay green).
- The mock's auto-add to "all-development" (pre-existing mismatch with the API, plan "Follow-ups").
- PNG content checks in the browser (the API checks the signature).

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event       | `src/features/upload/components/UploadCards.spec.tsx` |
| HTTP-level flows           | Jest + `renderHttpApp` / `fakeFetch`            | `src/app/App.spec.tsx`                            |
| Client and type            | Jest + `tsc -b` (`@ts-expect-error` case)       | `src/shared/api/http/uploads.spec.ts`             |
| Accessibility              | `jest-axe`                                      | `src/app/a11y.spec.tsx` (`/upload`)               |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build                      | Vite production build + size gate               | `npm run build`, `npm run size`                  |
| Manual / exploratory       | Browser (see §5)                                | n/a                                              |

**Environments**: Node 22.23.3 in a `node:22.23.3-bookworm-slim` container (no Node on the host), jsdom (automated);
manual checks pending in a desktop browser.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | 1 (AC1, FR-001) Title "Upload language pack (ZIP + app icon)", label "App icon (PNG)" without "(optional)", hint as the field's description | `UploadCards.spec.tsx` → "says the app icon is required and why"; `a11y.spec.tsx` → `/upload` has no axe violations | `UploadCards.tsx` | ✅ Pass |
| US1 | 2 (AC2, FR-002) No icon → "Choose an app icon (PNG). Every new version needs one.", nothing sent | `UploadCards.spec.tsx` → "asks for an app icon before uploading a language pack, and sends nothing" | `UploadCards.tsx` | ✅ Pass |
| US1 | 3 (FR-003) Icon over 2 MB → "The app icon must be 2 MB or smaller.", nothing sent | `UploadCards.spec.tsx` → "refuses an app icon over 2 MB before uploading, and sends nothing"; "accepts an app icon of exactly 2 MB" | `UploadCards.tsx`, `uploadRules.ts` | ✅ Pass |
| US1 | 4 (AC3, FR-004) With an icon the upload works as before; icon sent; files and notes cleared | `UploadCards.spec.tsx` → "uploads a language pack with an icon, and needs a language" (spy called with `icon: expect.any(File)`, inputs cleared); HTTP-level: `App.spec.tsx` → "uploads a language pack with its icon to the server" (`form.get('icon')` is a `File`) | `UploadCards.tsx` | ✅ Pass |
| US1 | 4 (AC3) The new version shows its icon in Inventory | Existing: `App.spec.tsx` → "shows the pack icon from the server and plays its preview from the address the server gives" (unchanged behavior) | `PreviewThumb.tsx` | ✅ Pass |
| US1 | 5 (AC5, FR-006) A server refusal of the icon is shown | `UploadCards.spec.tsx` → "shows the server's message when it refuses the icon" (contains; files kept); `App.spec.tsx` → "shows the server's refusal of the icon with its request id (spec 019, AC5)" | `UploadCards.tsx`, `transport.ts` | ✅ Pass |
| US2 | 1 (AC4, FR-005) The type rejects a pack without an icon | `uploads.spec.ts` → "does not accept a language pack upload without an icon (spec 019)" (two `@ts-expect-error` directives; typecheck failed against the old type, TS2578) | `types.ts` | ✅ Pass |
| US2 | 2 (AC4) Core-level pack sends book slug and icon | `uploads.spec.ts` → "sends the book slug and the icon for a core-level engine" (replaces "…no icon when there is none") | `uploads.ts` | ✅ Pass |
| US2 | 3 New icon → new key; first icon → first key | `uploads.spec.ts` → "gives a replaced icon its own key, and the first icon its first key again"; "starts a new key when the icon changes" | `uploads.ts` | ✅ Pass |
| — | FR-007 Engine and core uploads unchanged | `UploadCards.spec.tsx` engine/core cases; `uploads.spec.ts` engine/core cases (unchanged, green) | — | ✅ Pass |
| — | FR-008 Older specs carry a note | Review: `specs/001-cms-frontend/spec.md`, `specs/001-cms-frontend/contracts/cms-api.md`, `specs/003-http-client/research.md`, `specs/003-http-client/contracts/http-mapping.md` | docs | ✅ Done (no automation: documentation) |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Several things missing: ZIP, then language, then icon | `UploadCards.spec.tsx` → "asks for a ZIP before uploading anything", "uploads a language pack with an icon, and needs a language", "asks for an app icon…" | ✅ |
| Icon exactly 2 MB accepted | `UploadCards.spec.tsx` → "accepts an app icon of exactly 2 MB" | ✅ |
| Core-level engine without a core still gets the server's core message | `UploadCards.spec.tsx` → "requires a core for core-level engines" (now with an icon) | ✅ |
| Non-PNG icon forced past the picker | `UploadCards.spec.tsx` / `App.spec.tsx` AC5 cases (server answer simulated) | ✅ |
| New version of a pack that already has an icon | Same as AC2 (the form always asks); hint text in AC1 | ✅ |
| Files kept after a refused upload | `UploadCards.spec.tsx` → "shows the server's message when it refuses the icon" (both file inputs still hold their files) | ✅ |

## 5. Manual & Exploratory Checklist

- [ ] Keyboard-only: tab to "App icon (PNG)", open the picker, submit; the error toast is announced
- [ ] Screen reader reads the hint as the icon field's description
- [ ] Color contrast of the hint (theme `textSecondary`, already checked by `theme.spec`) in light and dark
- [ ] Responsive layout at 360px, 768px and 1280px
- [ ] Against a real API at or after `0e3f984`: upload with a PNG succeeds and the icon shows in Inventory; a renamed
      non-PNG gives "The icon is not a PNG image (request <id>)"
- [ ] Cross-browser: Chrome, Firefox, Safari, Edge (latest)

## 6. Results

### Latest `npm run verify` (at T003, `65584d5`; T004 to T006 change only documentation)

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint: 0 warnings, 0 errors |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅ 220/220 suites, 4567/4567 tests | an earlier run at the same tree had one unrelated timeout (spec 016 library delete dialog in `a11y.spec.tsx`, 30 s, under machine load); it passed alone (111/111) and on the full re-run |
| build       | ✅      | Vite production build |
| size        | ✅ 137.67 kB initial JS (budget 150 kB) | baseline before the feature: 137.66 kB |

### Coverage (`jest --coverage`, scoped to the touched files, running `src/features/upload`, `src/shared/api`, `src/app/App.spec.tsx`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| `src/features/upload/components/UploadCards.tsx` | 94.15% | 89.58% | 91.93% | 99.21% (uncovered line 234 is in the core card, unchanged) |
| `src/features/upload/model/uploadRules.ts` | 100% | 100% | 100% | 100% |
| `src/shared/api/http/uploads.ts` | 100% | 93.93% | 100% | 100% |
| `src/shared/api/mock/catalog.ts` | 91.71% | 78.85% | 99.03% | 96.32% |

## 7. Known Gaps & Risks

- The API contract was verified by reading the merged CLT-206 code, its Gherkin scenarios and `docs/openapi.yaml`, not
  against a running API (§5 covers it manually).
- The server's missing-icon and 413 messages are developer-facing (spec, Known limitations); the CMS form never
  triggers them. Possible API follow-up.
- Mock/API mismatch: the mock still auto-adds uploads to "all-development" (plan, Follow-ups); separate ticket.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | cms-app-dev agent | 2026-11-19 | Ready for QA |
| Reviewer  |      |      |          |
