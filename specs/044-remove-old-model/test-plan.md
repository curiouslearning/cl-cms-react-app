# Test Plan: Remove the old publishing model from the web app

**Feature**: `specs/044-remove-old-model/` | **Branch**: `issue-44` | **Date**: 2026-12-11
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: signed-in pages no longer ask for or show the old delivery status (the delivery banner, its provider, its
  model and its lazy slot are deleted).
- US2: the old Manifests pages, the channel button and the client's `publish`, `manifests`, `promote`,
  `previewDemote` and `demote` are deleted, in the HTTP client and the mock.
- US3: no old-model fields (`status`/`channel` on content items and previews, `autoAddManifest` on users) and no
  old-model wording (language delete rule and confirmation, publish preview problems, MCP token hints, mock retire
  message, README).

### Out of scope

- The API's own removal of the old routes and fields (curiouslearning/cl-cms-express-api#45). Until then the API
  still sends `status`, `channel`, `autoAddManifest` and `autoAddedTo`; the decoders ignore them.
- The Languages table's "In production" and "In development" count columns: the API has no other game count yet
  (spec clarifications); they stay until #45.
- The mock's internal per-item channel, used by its live-revision rule (spec 021); not visible through the client.

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behaviour (pages, shell) | Jest + React Testing Library + user-event | `src/app/layout/AppLayout.spec.tsx`, `src/features/**/*.spec.tsx` |
| API client and mock | Jest | `src/shared/api/http/*.spec.ts`, `src/shared/api/mock/*.spec.ts` |
| Domain logic | Jest (pure `model/` functions) | `languageRules.spec.ts`, `previewWords.spec.ts` |
| Build | prefetch map, start-up graph, size gate | `src/build/prefetchManifest.spec.ts`, `src/app/startup.spec.ts`, `npm run size` |
| Static analysis | `tsc -b` (strict), oxlint | `npm run typecheck`, `npm run lint` |

For pure deletions the red step was the type checker and the existing tests failing once the code was gone, and the
new "absence" tests below failing before the removal.

**Environments**: Node 22, jsdom (automated), macOS.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target | Status |
| --- | --- | --- | --- | --- |
| US1 | Any signed-in page makes no delivery-status request and shows no banner | `AppLayout.spec.tsx` → "asks for no old delivery status and shows no delivery banner on %s (spec 044, US1)" (`/inventory`, `/languages`, `/publish`) | `AppLayout.tsx` | ✅ Pass |
| US1 | The start-up bundle holds no delivery module | `publish/index.spec.ts` → "exposes only the Publish page: no old delivery banner or status provider (spec 044, US1)"; `startup.spec.ts` → "follows the real start-up import graph" | `publish/index.ts`, `lazyPages.ts` | ✅ Pass |
| US2 | No Manifests menu item or icon | `permissions.spec.ts` → "lists no Manifests link for %s"; typecheck of `SideNav.tsx` | `SideNav.tsx` | ✅ Pass |
| US2 | No `/manifests` prefetch entry | `prefetchManifest.spec.ts` → "warms no old Manifests section (spec 044, US2)"; `prefetch.spec.ts` (6 loaders) | `prefetchManifest.ts`, `sectionLoaders.ts` | ✅ Pass |
| US2 | Old `/manifests/...` links show the languages list | `App.spec.tsx` → "sends %s to the languages list", "replaces the manifests address in history, so Back does not return to it" | `routes.tsx` | ✅ Pass |
| US2 | No `manifests` or `publish` namespace; no promote/demote | `createHttpApi.spec.ts` → "covers all 146 CmsApi members: 138 requests and 8 synchronous ones, with no stubs"; `createMockApi.spec.ts` → "offers no old publishing or manifests namespace (spec 044, US2)", "offers no promote, demote or channel (spec 044, US2)" | `CmsApi.ts`, `createHttpApi.ts`, `createMockApi.ts` | ✅ Pass |
| US3 | Users have no `autoAddManifest`; `users.update` sends none | `http/users.spec.ts` → "lists allowed users, each with its stable id, from GET /api/users", "changes only what the patch names, with PATCH /api/users/{email}"; `dto.spec.ts` → "reads allowed users with their stable id (spec 047)"; mock `curation.spec.ts` → "adds, updates and removes allowed users (admin only)"; `UsersPage.spec.tsx` → "has no "Auto-add manifest" column and does not load manifests" | `types.ts`, `http/users.ts`, `dto.ts`, mock `curation.ts` | ✅ Pass |
| US3 | A language pack upload adds the pack to no manifest | `createMockApi.spec.ts` → "offers no old publishing or manifests namespace (spec 044, US2)" (`db` has no `manifests`) | mock `catalog.ts` | ✅ Pass |
| US3 | Content items and previews carry no channel; the Preview title is the item's title | `dto.spec.ts` → "reads no channel from a content item, whatever the API still sends (spec 044)"; `http/content.spec.ts` → previews; `PreviewDialog.spec.tsx` → "opens from a language pack thumbnail with title, orientation and boot status (no channel, spec 044)" | `dto.ts`, `content.ts`, `PreviewDialog.tsx` | ✅ Pass |
| US3 | The delete reason counts games without "production"/"development" | `languageRules.spec.ts` → "allows deleting only languages without games"; `LanguagesPage.spec.tsx` → "disables deleting a language that has games and explains why" | `languageRules.ts` | ✅ Pass |
| US3 | Publish problems say "has no uploaded pack" | `previewWords.spec.ts` → "words the problem %j" | `previewWords.ts` | ✅ Pass |
| US3 | Token page and delete confirmation say nothing of promote/demote or manifests | `TokensPage.spec.tsx` → "describes the edit permission without promote/demote or manifests (spec 044, US3)"; `LanguagesPage.spec.tsx` → "deletes a language without games after confirmation"; `LanguageRowActions.spec.tsx` (retire text) | `TokensPage.tsx`, `LanguagesPage.tsx`, mock `languageStatus.ts` | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| The API still sends `status` on a content item (even an unknown string) | `dto.spec.ts` → "reads no channel from a content item, whatever the API still sends (spec 044)" | ✅ |
| The API still sends `channel` on a preview | `http/content.spec.ts` → "creates a preview with POST /api/content-items/{id}/previews and checks its entry without the cookie" (answer carries `channel`) | ✅ |
| The API still sends `autoAddManifest` on a user | `contractFixtures.userJson` keeps the field; `dto.spec.ts` and `http/users.spec.ts` expect it dropped | ✅ |
| The API still sends `autoAddedTo` on an upload | `http/uploads.spec.ts` (answers carry it; the result does not) | ✅ |
| Version notes cancelled or unchanged write nothing | `NotesDialog.spec.tsx` → "closes without saving when cancelled or unchanged" (now spies on `content.updateNotes`) | ✅ |

## 5. Manual & Exploratory Checklist

- [ ] In mock mode, open Languages, Content versions and Publish: no "Delivery status" region, no request to
  `/api/publishing` in the network panel.
- [ ] Open a language pack preview: the dialog title is the item's title alone.
- [ ] Open `/manifests` and `/manifests/anything`: the languages list shows, and Back does not return to it.
- [ ] MCP & developer tools: the Edit radio and the "edit" badge's tooltip say "edits content and the language
  library".

These were not run by hand for this change; the automated checks above cover each point.

## 6. Results

### Latest `npm run verify` (its steps run one after another, at `ed492d1`, 2026-12-11, macOS, load average about 3)

| Gate | Result | Notes |
| --- | --- | --- |
| lint | ✅ | `npm run lint`, exit 0 |
| typecheck | ✅ | `npm run typecheck` (`tsc -b`), exit 0 |
| test | ✅ 5024/5024 tests, 231/231 suites | `npx jest --coverage --maxWorkers=2`, 110 s |
| build | ✅ | `npm run build`, exit 0 |
| size | ✅ 137.76 kB of 150 kB initial JS | `npm run size`, chunk graph sound |

The same steps gave the same results at `9d6fe28` (the last code commit). Before the change (#47's tip) the suite
was 244 suites and 5269 tests: the removal took away 13 suites and 245 tests.

### Coverage

| Scope | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| All files | 91.01% | 83.19% | 92.61% | 92.97% |
| `src/shared/api/http/` | 95.32% | 89.44% | 97.94% | 96.83% |
| `src/shared/api/mock/` | 92.42% | 80.12% | 93.58% | 94.54% |
| `src/shared/api/http/dto.ts`, `users.ts` | 100% | 100% | 100% | 100% |
| `src/shared/api/mock/curation.ts` | 98.64% | 90.62% | 100% | 100% |
| `src/features/languages/model/languageRules.ts` | 100% | 100% | 100% | 100% |
| `src/app/layout/AppLayout.tsx` | 100% | 100% | 100% | 100% |

## 7. Known Gaps & Risks

- The Languages table still shows "In production" and "In development" counts, from the API's only game counts;
  they go with #45.
- The mock still keeps a per-item channel for its live-revision rule; it changes with the API's rule (#45).
- Open web PRs #25, #26 and #27 touch the same lines in `routes.tsx`, `lazyPages.ts`, `prefetchManifest.ts`,
  `sectionLoaders.ts`, `SideNav.tsx`, `CmsApi.ts`, `createHttpApi.spec.ts` (member and request counts), the four
  spec documents and `CHANGELOG.md`; whichever merges second resolves the conflicts.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
