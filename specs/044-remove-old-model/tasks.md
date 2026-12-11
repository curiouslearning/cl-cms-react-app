---

description: "Tasks for spec 044, removing the old Manifests and promote/demote code (React)"
---

# Tasks: Remove the old Manifests and promote/demote code (Git Issue #44)

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Prerequisites**: branch `issue-44` from the tip of `issue-47` (stacked)

**Tests**: MANDATORY (Constitution III). For removals, "red" is the typecheck and the remaining tests failing once the
code is gone, until every reference is cleaned; new assertions (no polling, no `/manifests` key, no namespaces, the
new wording) are written first and seen failing.

## Format: `[ID] [P?] [Story] Description`

## Commits

- One task = one commit with its code, its tests and its `[X]` here: `<type>(remove-old-model): <TaskID> <summary>`,
  body `Spec: specs/044-remove-old-model/tasks.md#<TaskID>`.
- Fast mode (the user's instruction for this work): each code commit runs `npm run lint`, `npm run typecheck` and the
  spec files of the files it touches, and says so in a `Gates (fast mode): …` body line. Docs-only commits change no
  code. `npm run verify` runs once at the branch tip (T012).

## Phase 1: User Story 1 - no delivery polling (P1)

- [X] T001 [US1] Remove the old delivery banner and its polling: `DeliveryStatusProvider`, `DeliveryBanner`,
  `delivery-context`, `useDeliveryActions`, `model/deliveryModel` (and their specs) from `src/features/publish`;
  `DeliveryBannerSlot` (and spec) from `src/app/layout`; `AppLayout` renders the page without them; the publish
  `index.ts` exports only the page. Tests first: `AppLayout.spec.tsx` (a signed-in page makes no `publish.status`
  call and shows no delivery banner), `startup.spec.ts` (the list of lazy modules).

## Phase 2: User Story 2 - no Manifests, channels or old publishing (P1)

- [X] T002 [US2] Remove the Manifests feature: `src/features/manifests/` (pages, model, test host, 42 tests), the
  lazy loaders (`lazyPages.ts`, `sectionLoaders.ts`), the `/manifests` icon (`SideNav.tsx`) and prefetch mapping
  (`src/build/prefetchManifest.ts`); the `/manifests/*` redirect stays. Tests first: `SideNav.spec.tsx` (no
  `/manifests` key), `prefetch` spec of the build map (no `/manifests` entry); `App.spec.tsx` keeps the redirect.
- [X] T003 [US2] [US3] Remove the channel button and promote/demote: `ChannelButton.tsx`, `useChannelActions.ts` and
  its spec; `content.promote`/`previewDemote`/`demote` (`CmsApi.ts`, `http/content.ts`, mock `catalog.ts`),
  `demotionCascade`, `ContentRef`; the channel on `InventoryItem` (`status`) and `PreviewInfo` (`channel`), the
  Preview dialog title. Tests first: `createHttpApi.spec.ts`/`createMockApi.spec.ts` (no promote/demote),
  `PreviewDialog.spec.tsx` (the title is the item's title).
- [X] T004 [US2] Remove the old publishing client: `CmsApi.publish` (status, changes, rebuild, publish),
  `http/publish.ts`, the delivery DTOs and types, `memory.publicBaseUrl`, the mock's `mockPublish`, `db.delivery`, the
  runtime's `touch()` and the controls' publish failure. Tests first: the namespace lists in `createHttpApi.spec.ts`
  and `createMockApi.spec.ts`.
- [X] T005 [US2] [US3] Remove the manifests client and `autoAddManifest`/`autoAddedTo`: `CmsApi.manifests`,
  `http/manifests.ts`, `memory.manifestUrls`, `sessionGuard`, the manifest DTOs and types, the mock's
  `mockManifests`, `db.manifests`, seeded manifests and auto-add to "all-development"; `autoAddManifest` in
  `AllowedUser`, `AllowedUserPatch`, `http/users.ts`, the mock users and fixtures; `autoAddedTo` in
  `http/uploads.ts`. Tests first: `http/users.spec.ts` (update sends no `autoAddManifest`), `dto.spec.ts`, mock
  `curation.spec.ts` (an upload adds to no manifest).

## Phase 3: User Story 3 - old-model wording (P2)

- [X] T006 [US3] Reword: the language delete rule and confirmation (`languageRules.ts`, `LanguagesPage.tsx`), the
  v2 publish problems (`previewWords.ts`), the token permission hints (`TokensPage.tsx`), the mock's retire message
  (`languageStatus.ts`), and old comments (`UsersPage.tsx`, `permissions.ts`, `InventoryPage.tsx`, `ItemLine.tsx`,
  `UploadCards.tsx`, `routes.tsx`, `chunkGraph.ts`), and the `README.md` intro. Tests first in the specs of each
  file.

## Phase 4: Living documents

- [X] T007 Update `docs/specs/PRD.md`: R-35, R-36, R-37 no longer delivered by the web app; notes; version, date,
  change log.
- [X] T008 Update `docs/specs/DEVSPEC.md`: sections 3, 7, 8, 17, 18, 23, 24, 25, 26, 27; version, date, change log.
- [X] T009 Update `docs/specs/UISPEC.md`: the delivery banner, the Manifests screens, the Preview title, the delete
  rule, the publish problems and the token hints; version, date, change log.
- [ ] T010 Update `docs/specs/TESTSPEC.md`: the removed spec files, the inventory counts, section 30 and the
  requirement coverage; version, date, change log.

## Phase 5: Polish

- [ ] T011 `CHANGELOG.md`: an entry under `[Unreleased]` → Removed, with a link to this folder.
- [ ] T012 Run `npm run verify`; generate `specs/044-remove-old-model/test-plan.md` from
  `.specify/templates/test-plan-template.md` with the results (final task).

## Dependencies

T001 → T002 → T003 → T004 → T005 → T006 → T007–T010 → T011 → T012.
