---
description: "Task list for the CMS frontend migration"
---

# Tasks: CMS Frontend Migration

**Input**: Design documents from `specs/001-cms-frontend/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/](./contracts/)

**Tests**: required by Constitution III. Each task writes its colocated `*.spec.ts(x)` cases **first**, runs them red,
then implements until they're green. Test and code ship in the same commit, so every commit passes `npm run verify`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task serves (US1–US9)

---

## Phase 1: Setup

- [X] T001 Add runtime dependencies and UI primitives:
  - `react-router@7.18.4`, `@radix-ui/react-dialog` and `@radix-ui/react-alert-dialog`;
  - shadcn primitives in `src/shared/ui/` (`input`, `label`, `card`, `badge`, `table`, `textarea`, `native-select`,
    `dialog`, `alert-dialog`);
  - `--success` and `--warning` theme tokens in `src/index.css`;
  - jsdom polyfills (`TextEncoder`) in `src/test/setup.ts`, if the router needs them.

---

## Phase 2: Foundational (blocks every story)

- [X] T002 [P] Formatting helpers `fmtBytes`, `fmtTime`, `relativeDays` and `shortId` in `src/shared/lib/format.ts`,
  with `format.spec.ts`
- [X] T003 [P] The API contract: `src/shared/api/types.ts`, `CmsApi.ts` and `errors.ts` (`ApiError`,
  `SessionExpiredError`, `NotImplementedError`, `errorMessage()`), with `errors.spec.ts`
- [X] T004 Mock seed and in-memory database in `src/shared/api/mock/seed.ts` and `db.ts`, with `db.spec.ts` (the seed
  is internally consistent: every item's engine exists, and the counts match)
- [X] T005 Mock implementation, part 1 (`session`, `languages`, `content`, `slugs`, `uploads`, plus `controls`) in
  `src/shared/api/mock/createMockApi.ts`, with `createMockApi.spec.ts`
- [X] T006 Mock implementation, part 2 (`manifests` with resolution and validation, `publish` with the revision clock,
  `tokens`, `users`) in `src/shared/api/mock/`, with specs
- [X] T007 `createApi` mode switch, the `http/createHttpApi.ts` placeholder, and `ApiProvider` + `useApi` +
  `withSessionGuard` in `src/shared/api/`, with `ApiProvider.spec.tsx` and `createApi.spec.ts`
- [X] T008 [P] `useAsync` hook in `src/shared/hooks/useAsync.ts`, with `useAsync.spec.tsx`
- [X] T009 [P] `ToastProvider`/`useToast` and `ConfirmProvider`/`useConfirm` in `src/shared/ui/toaster.tsx` and
  `confirm.tsx`, with specs

**Checkpoint**: the data seam, the mock and the UI plumbing are ready.

---

## Phase 3: User Story 1 - Sign in and navigate by address (P1) 🎯 MVP

**Independent Test**: sign in as each role, navigate by nav and history, open an unknown address.

- [X] T010 [P] [US1] Permissions model (`canEdit`, `isAdmin`, `normalizeRole`, `navItemsFor`) in
  `src/features/auth/model/permissions.ts`, with `permissions.spec.ts`
- [X] T011 [US1] `SessionProvider`/`useSession` and `SignInPage` (redirect vs mock sign-in, the not-configured notice,
  the session-expired notice) in `src/features/auth/`, with specs
- [X] T012 [US1] `RequireSession` and `RequireRole` route guards in `src/features/auth/components/`, with specs
- [X] T013 [US1] App shell and routes:
  - `src/app/routes.tsx`, `App.tsx`, `layout/AppLayout.tsx`, `layout/SideNav.tsx` and `pages/NotFoundPage.tsx`;
  - `src/main.tsx` wiring;
  - the test helper `src/app/test/renderApp.tsx`;
  - remove the `counter` demo feature;
  - `App.spec.tsx` covering US1 scenarios 1–9.

---

## Phase 4: User Story 2 - Manage supported languages (P1)

- [X] T014 [P] [US2] Language rules (`validateLanguageInput`, `deleteBlockReason`) in
  `src/features/languages/model/languageRules.ts`, with a spec
- [X] T015 [US2] `LanguagesPage`: the table, the read-only mode for contributors, and delete with its guard and
  confirmation. In `src/features/languages/components/`, with `LanguagesPage.spec.tsx`
- [X] T016 [US2] `LanguageForm` on `/languages/new` and `/languages/:code/edit`: validation, the permanent-code
  warning, and "not found". With `LanguageForm.spec.tsx`

---

## Phase 5: User Story 3 - Inventory and release channels (P2)

- [X] T017 [P] [US3] `buildTree` and `describeItem` in `src/features/inventory/model/`, with specs
- [X] T018 [US3] `InventoryPage` with the engine/core/lang tree, item lines, the empty state and a contributor view,
  with `InventoryPage.spec.tsx`
- [X] T019 [US3] Promote and demote via the channel badge: confirmation, a dry-run cascade list with a second
  confirmation, and a result toast. With specs
- [X] T020 [US3] `NotesDialog` (edit or clear notes) and the per-engine orientation select, with specs

---

## Phase 6: User Story 4 - Curate manifests (P2)

- [X] T021 [P] [US4] Manifest model in `src/features/manifests/model/`, with specs:
  - `isProtected`, `isReadOnly`;
  - `languageCombos`, `allCombos`;
  - checklist rows with orphan rows;
  - `toggleEntry`, `moveEntry`;
  - `validateDraft`.
- [X] T022 [US4] `ManifestListPage` (table, status badges, protected badge, row → `/manifests/:id`), with a spec
- [X] T023 [US4] `ManifestEditorPage` header form: type, language pick filling in the names, enabled, description,
  static URL, save, delete, read-only mode and "not found". With a spec
- [X] T024 [US4] `LanguageChecklist`: tick/untick saves straight away, a row settings panel, the pinned-version
  options (including "missing"), and a double confirmation for development. With a spec
- [X] T025 [US4] `EntryList` for "other" manifests: add (combo + channel), move up/down, remove, a double confirmation
  for development, and per-entry fields. With a spec

---

## Phase 7: User Story 5 - Reserve slugs and upload (P3)

- [X] T026 [P] [US5] Upload rules (`engineUploadMeta`, `coreSelectState`, the option labels) in
  `src/features/upload/model/uploadRules.ts`, with a spec
- [X] T027 [US5] Slug reservation cards (engine and core) with the permanent-identity confirmation, with a spec
- [X] T028 [US5] Upload cards (engine, core content, language pack + icon) with prefill, validation and result toasts,
  on `UploadPage`. With specs

---

## Phase 8: User Story 6 - Delivery status and publish (P3)

- [X] T029 [P] [US6] `deliveryModel` (CMS, PUBLIC and overall states, labels, poll interval) in
  `src/features/publish/model/deliveryModel.ts`, with a spec
- [X] T030 [US6] `useDeliveryStatus` polling and `DeliveryBanner` (state, meta, error, Retry, Publish detail link),
  mounted in `AppLayout`. With specs
- [X] T031 [US6] `PublishPage`: last publish, backends table, CDN row, reconciliation and publishing detail, "what
  changed", rebuild and publish actions, the last job result, and a contributor view. With a spec

---

## Phase 9: User Story 7 - MCP tokens (P3)

- [X] T032 [US7] `TokensPage` (create form with the inline error, a permission choice gated by role, own tokens, all
  tokens grouped by owner for admins, delete) and `TokenRevealDialog` (show once, copy with a fallback). With specs

---

## Phase 10: User Story 8 - User management (P3)

- [ ] T033 [US8] `UsersPage`: add, change role or auto-add manifest with revert on failure, and remove with
  confirmation. With a spec

---

## Phase 11: User Story 9 - Preview (P4)

- [ ] T034 [P] [US9] Preview log reducer (Waiting/Booting/Running/Error, ready detection, error count, watchdog) in
  `src/features/preview/model/previewLog.ts`, with a spec
- [ ] T035 [US9] `PreviewDialog` (phone frame by orientation, console, Clear log, Escape to close) and
  `public/mock-preview.html`, opened from the inventory thumbnails. With specs

---

## Phase 12: Polish & Cross-Cutting Concerns

- [ ] T036 [P] Update `README.md` (app overview, mock vs HTTP mode, `window.cmsMock`, routes) and run the
  `quickstart.md` validation in a browser
- [ ] T037 Run `npm run verify` and `npm run test:coverage`. All gates green, and the numbers are recorded for the
  test plan
- [ ] T038 Update `CHANGELOG.md` under `[Unreleased]` (the feature, the new dependencies, the counter demo removal)
- [ ] T040 [P] Move the React contexts and hooks that sit in `model/` folders (`features/auth/model/session-context.ts`,
  `features/languages/model/outlet.ts`) into `components/`, so `model/` stays pure TypeScript (Constitution II)
- [ ] T039 Generate `specs/001-cms-frontend/test-plan.md` from `.specify/templates/test-plan-template.md` (final task)

> Constitution: each task is delivered as exactly **one commit** (`<type>(cms-frontend): <TaskID> <summary>`).

---

## Dependencies & Execution Order

- Setup (T001) → Foundational (T002–T009) → US1 (T010–T013) → then every other story. US2–US9 depend only on US1's
  shell and routes.
- Inside a story, the model task comes first, then the pages.
- The US9 thumbnail hook-up (T035) touches the inventory `ItemLine` (T018).
- The US6 banner (T030) mounts in `AppLayout` (T013).
- Polish goes last. T040 was added during implementation; T039 is still the final task.

## Parallel Opportunities

- T002, T003, T008 and T009 touch separate files.
- The model tasks T010, T014, T017, T021, T026, T029 and T034 are pure and independent.

## Implementation Strategy

MVP = Phases 1–3 (the shell navigable against the mock). Then deliver the stories in priority order: US2 → US3/US4 →
US5–US8 → US9. The suite stays green at every commit.
