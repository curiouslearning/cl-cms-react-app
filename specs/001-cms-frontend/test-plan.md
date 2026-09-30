# Test Plan: CMS Frontend Migration

**Feature**: `specs/001-cms-frontend/` | **Branch**: `001-cms-frontend` | **Date**: 2026-09-30
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` were complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1–US9: sign-in and routing, languages, inventory and release channels, manifests, slugs and uploads, delivery
  status and publishing, MCP tokens, user management, and the language pack preview.
- The `CmsApi` data seam, its in-memory mock, and the `VITE_API_MODE` switch (FR-005 to FR-008).

### Out of scope

- **The real HTTP client** (`src/shared/api/http/createHttpApi.ts` is a placeholder). Another agent is building it,
  and it needs its own tests against `contracts/cms-api.md`.
- **The Google OAuth flow.** It is a server redirect, and only the link to it is tested.
- **The server, the device app and the public landing page.**

## 2. Test Approach

| Level                      | Tooling                                         | Location                                                 |
| -------------------------- | ----------------------------------------------- | -------------------------------------------------------- |
| Behavior (pages, dialogs)  | Jest + React Testing Library + user-event       | `src/features/*/components/*.spec.tsx`, `src/app/App.spec.tsx` (beside target) |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/*/model/*.spec.ts` (beside target)         |
| Data seam and mock         | Jest                                            | `src/shared/api/**/*.spec.ts(x)`                         |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`                      |
| Build                      | Vite production build                           | `npm run build`                                          |
| Manual / exploratory       | Browser + assistive tech (see §5)               | n/a                                                      |

- **Page tests** render through `renderRoute()` (one page, with providers, a memory router and a mock at zero
  latency) or `renderApp()` (the whole route table).
- **Polling and watchdogs** use Jest fake timers together with the mock's injectable clock (`now`, `publishMs`,
  `rebuildMs`).

**Environments**: Node 22.23, jsdom 26 through a custom environment that passes Fetch, AbortController, Encoding and
structuredClone through (`src/test/jsdom-environment.cjs`). Manual checks ran in the Claude desktop browser pane
(Chromium) at 1280 px and 375 px widths.

## 3. Traceability Matrix

Spec file paths are relative to `src/`. Every scenario passes.

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | 1 Signed out → only the sign-in screen | `app/App.spec.tsx` → "shows only the sign-in screen when signed out, whatever the address" | `app/routes.tsx`, `features/auth/components/guards.tsx` | ✅ |
| US1 | 2 Sign-in not configured → notice, no action | `features/auth/components/SignInPage.spec.tsx` → "explains when Google sign-in is not configured" | `SignInPage.tsx` | ✅ |
| US1 | 3 Root → Languages | `app/App.spec.tsx` → "opens the Languages section at the root address" | `app/routes.tsx` | ✅ |
| US1 | 4 Nav changes address and marks current page | `app/App.spec.tsx` → "navigates by address and marks the current section" | `app/layout/SideNav.tsx` | ✅ |
| US1 | 5 Back button | `app/App.spec.tsx` → "supports the browser back button" | `app/routes.tsx` | ✅ |
| US1 | 6 No User Management for non-admins; its address refused | `app/App.spec.tsx` → "hides User Management from non-admins and refuses its address"; `guards.spec.tsx` → "refuses other roles without rendering the page" | `guards.tsx`, `model/permissions.ts` | ✅ |
| US1 | 7 Unknown address → page not found | `app/App.spec.tsx` → "shows "page not found" for unknown addresses" | `app/pages/NotFoundPage.tsx` | ✅ |
| US1 | 8 Sign out | `app/App.spec.tsx` → "shows who is signed in and signs out to the sign-in screen" | `app/layout/AppLayout.tsx` | ✅ |
| US1 | 9 Expired session → sign-in with notice | `app/App.spec.tsx` → "returns to sign-in with a notice when the session expires"; `SessionProvider.spec.tsx` → "marks the session expired when any call reports it" | `SessionProvider.tsx`, `shared/api/sessionGuard.ts` | ✅ |
| US2 | 1 Table with counts | `features/languages/components/LanguagesPage.spec.tsx` → "lists languages with names, description and game counts" | `LanguagesPage.tsx` | ✅ |
| US2 | 2 Add a language | `LanguageForm.spec.tsx` → "adds a language from /languages/new" | `LanguageForm.tsx` | ✅ |
| US2 | 3 Missing field named, nothing saved | `LanguageForm.spec.tsx` → "names the missing field and saves nothing"; `languageRules.spec.ts` → "requires a display name, then a code for new languages" | `LanguageForm.tsx`, `model/languageRules.ts` | ✅ |
| US2 | 4 Permanent-code warning | `LanguageForm.spec.tsx` → "warns that the code is permanent" | `LanguageForm.tsx` | ✅ |
| US2 | 5 Edit names, code locked | `LanguageForm.spec.tsx` → "edits names but not the code" | `LanguageForm.tsx` | ✅ |
| US2 | 6 Delete a language without games | `LanguagesPage.spec.tsx` → "deletes a language without games after confirmation", "keeps the language when the deletion is cancelled" | `LanguagesPage.tsx` | ✅ |
| US2 | 7 Delete disabled with reason | `LanguagesPage.spec.tsx` → "disables deleting a language that has games and explains why" | `model/languageRules.ts` | ✅ |
| US2 | 8 Contributors read-only | `LanguagesPage.spec.tsx` → "is read-only for contributors"; `LanguageForm.spec.tsx` → "refuses the form to contributors" | `LanguagesPage.tsx`, `app/routes.tsx` | ✅ |
| US2 | 9 Edit form survives reload | `LanguageForm.spec.tsx` → "reopens the edit form on reload of its address" | `app/routes.tsx` | ✅ |
| US3 | 1 Tree grouped and sorted | `features/inventory/components/InventoryPage.spec.tsx` → "groups content by engine, sorted by title, with slug and count"; `buildTree.spec.ts` (all) | `InventoryTree.tsx`, `model/buildTree.ts` | ✅ |
| US3 | 2 Label, version, channel, size | `InventoryPage.spec.tsx` → "lists engine runtimes, then cores with their packs, with version, channel and size" | `ItemLine.tsx` | ✅ |
| US3 | 3 Empty inventory | `InventoryPage.spec.tsx` → "shows "No content yet." for an empty inventory" | `InventoryPage.tsx` | ✅ |
| US3 | 4 Promote | `useChannelActions.spec.tsx` → "promotes a development item after confirmation" | `useChannelActions.ts`, `ChannelButton.tsx` | ✅ |
| US3 | 5 Cascading demote, two confirmations | `useChannelActions.spec.tsx` → "confirms twice before a cascading demotion and reports the dependants" | `useChannelActions.ts` | ✅ |
| US3 | 6 Cancel changes nothing | `useChannelActions.spec.tsx` → "changes nothing when either confirmation is cancelled" | `useChannelActions.ts` | ✅ |
| US3 | 7 Edit / clear version notes | `NotesDialog.spec.tsx` → "edits existing notes", "adds notes to an item without any, and clears them again" | `NotesDialog.tsx` | ✅ |
| US3 | 8 Engine orientation | `NotesDialog.spec.tsx` → "sets an engine orientation" | `OrientationControl.tsx` | ✅ |
| US3 | 9 Contributors see plain text | `InventoryPage.spec.tsx` → "gives contributors plain channel badges without actions"; `NotesDialog.spec.tsx` → "shows notes and orientation as plain text to contributors" | `InventoryPage.tsx` | ✅ |
| US4 | 1 Manifest table and protected badge | `ManifestListPage.spec.tsx` → "lists manifests with type, language, entries, status, enabled and last edit", "marks the protected manifest" | `ManifestListPage.tsx` | ✅ |
| US4 | 2 Editor by address, fields, static URL | `ManifestEditorPage.spec.tsx` → "opens a manifest by address with its fields and static URL"; `ManifestListPage.spec.tsx` → "opens a manifest from its row" | `ManifestEditor.tsx` | ✅ |
| US4 | 3 Pick language → names + checklist | `ManifestEditorPage.spec.tsx` → "creates a language manifest, filling the names from the language"; `LanguageChecklist.spec.tsx` → "lists the content of the manifest language with inclusion, badges and packs" | `ManifestEditor.tsx`, `LanguageChecklist.tsx` | ✅ |
| US4 | 4 Tick/untick saves straight away | `LanguageChecklist.spec.tsx` → "saves straight away when a row is ticked or unticked", "remembers the settings of an unticked row while the editor is open" | `LanguageChecklist.tsx` | ✅ |
| US4 | 5 Row settings | `LanguageChecklist.spec.tsx` → "edits a row: title override, user type, pinned version and cacheable" | `EntryParts.tsx` | ✅ |
| US4 | 6 Development needs two confirmations | `LanguageChecklist.spec.tsx` → "needs two confirmations to switch a row to development"; `EntryList.spec.tsx` → "needs two confirmations to add development content", "needs two confirmations to switch an entry to development" | `useConfirmDevelopment.ts` | ✅ |
| US4 | 7 "Other" entries: add, reorder, remove, save | `EntryList.spec.tsx` → "adds, reorders and removes entries, then saves them", "edits entry fields and keeps them until saved" | `EntryList.tsx` | ✅ |
| US4 | 8 Save needs a name / a language | `ManifestEditorPage.spec.tsx` → "refuses to save without a name or a language" | `model/manifestModel.ts` | ✅ |
| US4 | 9 Delete | `ManifestEditorPage.spec.tsx` → "deletes a manifest after confirmation" | `ManifestEditor.tsx` | ✅ |
| US4 | 10 Protected / contributor read-only | `ManifestEditorPage.spec.tsx` → "makes the protected manifest read-only for everyone", "is read-only for contributors, who cannot open /manifests/new"; `LanguageChecklist.spec.tsx` → "is read-only for contributors"; `EntryList.spec.tsx` → "shows the protected manifest read-only" | `model/manifestModel.ts` | ✅ |
| US5 | 1 Reserve engine slug | `ReserveCards.spec.tsx` → "reserves an engine slug after confirming it is permanent", "asks for a slug and reports duplicates", "does nothing when the reservation is cancelled" | `ReserveCards.tsx` | ✅ |
| US5 | 2 Reserve core slug | `ReserveCards.spec.tsx` → "reserves a core slug for an initialized core-level engine only" | `ReserveCards.tsx` | ✅ |
| US5 | 3 Prefill engine metadata | `UploadCards.spec.tsx` → "prefills engine metadata from an initialized engine"; `uploadRules.spec.ts` → "prefills the engine form from an initialized engine, blanks otherwise" | `UploadCards.tsx` | ✅ |
| US5 | 4 "Choose a ZIP" | `UploadCards.spec.tsx` → "asks for a ZIP before uploading anything" | `UploadCards.tsx` | ✅ |
| US5 | 5 Language pack needs a language | `UploadCards.spec.tsx` → "uploads a language pack with an icon, and needs a language" | `UploadCards.tsx` | ✅ |
| US5 | 6 Core selector disabled without a core level | `UploadCards.spec.tsx` → "uploads a language pack with an icon, and needs a language" (disabled), "requires a core for core-level engines"; `uploadRules.spec.ts` → "disables the core selector until a core-level engine is picked" | `model/uploadRules.ts` | ✅ |
| US5 | 7 Upload lands in development and shows in Inventory | `UploadCards.spec.tsx` → "initializes a reserved engine with its first upload into development", "uploads core content for a reserved core", "locks engine settings for contributors uploading a new version" | `UploadCards.tsx` | ✅ See note¹ |
| US6 | 1 Banner on every section | `DeliveryBanner.spec.tsx` → "appears on every section with the delivery state, revisions and a publish detail link" | `DeliveryBanner.tsx`, `AppLayout.tsx` | ✅ |
| US6 | 2 Faster refresh while moving | `DeliveryBanner.spec.tsx` → "refreshes faster while delivery is moving and settles when current"; `deliveryModel.spec.ts` → "polls fast unless current" | `DeliveryStatusProvider.tsx` | ✅ |
| US6 | 3 Failed → error + Retry for editors | `DeliveryBanner.spec.tsx` → "shows a failed publish with its error and a Retry for editors", "offers no Retry to contributors" | `DeliveryBanner.tsx` | ✅ |
| US6 | 4 Publish page detail | `PublishPage.spec.tsx` → "shows the last publish with its age, backends, CDN and the delivery detail" | `PublishPage.tsx` | ✅ |
| US6 | 5 What changed | `PublishPage.spec.tsx` → "lists what changed since the last publish", "says when nothing changed" | `PublishPage.tsx` | ✅ |
| US6 | 6 Publish disables until finished | `PublishPage.spec.tsx` → "publishes to PUBLIC, disabling the button until the status reports it finished", "starts a fresh full reconciliation" | `PublishPage.tsx`, `useDeliveryActions.ts` | ✅ |
| US6 | 7 Contributors see, can't act | `PublishPage.spec.tsx` → "lets contributors see the status but not act on it" | `PublishPage.tsx` | ✅ |
| US7 | 1 Name required inline | `TokensPage.spec.tsx` → "asks for a name inline and creates nothing" | `TokensPage.tsx` | ✅ |
| US7 | 2 Value shown once | `TokensPage.spec.tsx` → "shows a new token once, copies it, and lists it by its last four characters" | `TokenRevealDialog.tsx` | ✅ |
| US7 | 3 Copy, with fallback | same test; `TokensPage.spec.tsx` → "selects the value and explains when copying fails" | `TokenRevealDialog.tsx` | ✅ |
| US7 | 4 Listed masked with permission and time | `TokensPage.spec.tsx` → "shows a new token once, copies it, and lists it by its last four characters" | `TokensPage.tsx` | ✅ |
| US7 | 5 Contributors upload-only | `TokensPage.spec.tsx` → "offers contributors upload-only tokens" | `TokensPage.tsx` | ✅ |
| US7 | 6 Delete own token | `TokensPage.spec.tsx` → "deletes your own token after confirmation" | `TokensPage.tsx` | ✅ |
| US7 | 7 Admin sees all by owner | `TokensPage.spec.tsx` → "shows admins every token grouped by owner, deletable", "hides the all-tokens view from non-admins" | `TokensPage.tsx` | ✅ |
| US8 | 1 Allowlist table | `UsersPage.spec.tsx` → "lists allowed users with role, auto-add manifest, note and who added them" | `UsersPage.tsx` | ✅ |
| US8 | 2 Add user / "Enter email" | `UsersPage.spec.tsx` → "adds a user, and asks for an email first" | `UsersPage.tsx` | ✅ |
| US8 | 3 Change role / manifest, revert on failure | `UsersPage.spec.tsx` → "changes a role and an auto-add manifest", "puts the previous value back when saving fails" | `UsersPage.tsx` | ✅ |
| US8 | 4 Remove user | `UsersPage.spec.tsx` → "removes a user after confirmation" | `UsersPage.tsx` | ✅ |
| US9 | 1 Opens with title, channel, orientation, status | `PreviewDialog.spec.tsx` → "opens from a language pack thumbnail with title, channel, orientation and boot status", "uses the landscape frame for landscape engines" | `PreviewDialog.tsx`, `inventory/components/PreviewThumb.tsx` | ✅ |
| US9 | 2 Console lines, Running / Error | `PreviewDialog.spec.tsx` → "lists the game console and switches to Running when it is ready", "shows Error with a count when the game logs errors before it runs"; `previewLog.spec.ts` (all) | `model/previewLog.ts` | ✅ |
| US9 | 3 Preview unavailable | `PreviewDialog.spec.tsx` → "says when the preview is unavailable" | `PreviewDialog.tsx` | ✅ |
| US9 | 4 Escape / Close | `PreviewDialog.spec.tsx` → "clears the log and closes with Escape or Close" | `PreviewDialog.tsx` | ✅ |

¹ US5-7: the upload tests assert the new item in the mock database, which is the store the Inventory page reads, and
`shared/api/mock/createMockApi.spec.ts` confirms that `content.inventory()` lists uploaded items. No single spec
drives an upload and then opens Inventory; §5 lists that as a manual check.

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| Session expires during an action → sign-in with the notice, not a generic error | `app/App.spec.tsx` → "returns to sign-in with a notice when the session expires"; `shared/api/ApiProvider.spec.tsx` → "notifies listeners when any call reports an expired session" | ✅ |
| Failed request → server message in a toast, section still usable | `useChannelActions.spec.tsx` → "shows server errors as a notification"; `LanguageForm.spec.tsx` → "shows server errors inline"; `ReserveCards.spec.tsx` → "asks for a slug and reports duplicates" | ✅ |
| Failed load → error in place of the content | `LanguagesPage.spec.tsx` → "shows a load failure in place of the table"; `DeliveryBanner.spec.tsx` → "says when the status cannot be loaded, and retries on request" | ✅ |
| Orphan manifest entry stays visible ("not in inventory") | `LanguageChecklist.spec.tsx` → "keeps entries missing from the inventory visible, flags them and shows missing pinned versions" | ✅ |
| Pinned version no longer stored → "missing" | same test; `curation.spec.ts` → "resolves entries to packs and reports problems" | ✅ |
| Unknown manifest / language address → "not found" | `ManifestEditorPage.spec.tsx` → "says when the manifest does not exist"; `LanguageForm.spec.tsx` → "says when the language does not exist" | ✅ |
| Deep link to a section the role can't use → "not authorized" | `app/App.spec.tsx` → "hides User Management from non-admins and refuses its address"; `ManifestEditorPage.spec.tsx` → "is read-only for contributors, who cannot open /manifests/new" | ✅ |
| Hung game boot (25 s) | `PreviewDialog.spec.tsx` → "reports a hung game after 25 seconds without output" | ✅ |
| Contributor uploading a version of an initialized engine (metadata locked, 403 guarded) | `UploadCards.spec.tsx` → "locks engine settings for contributors uploading a new version"; `createMockApi.spec.ts` → "stops contributors from changing an existing engine configuration" | ✅ |
| Mock switch: `VITE_API_MODE=http` uses the HTTP client; the session survives reload in mock mode | `shared/api/createApi.spec.ts` (all) | ✅ |

## 5. Manual & Exploratory Checklist

These were walked through on 2026-09-30 against the mock with `npm run dev`, following [quickstart.md](./quickstart.md).

- [x] Sign in as admin, then reload `/inventory`: the session is kept and the tree renders
- [x] Preview a language pack: the demo game boots, the console shows its messages, and the status reaches Running
- [x] Manifest editor for `mf-en`: the form, the checklist and resolved packs render; Save sits left-aligned (a
  full-width button bug was found and fixed)
- [x] Publish to PUBLIC: the banner goes from "Not yet current" to "Current on PUBLIC", and the last publish reads "today"
- [x] Responsive layout at 375 px (the nav wraps, tables scroll within their card) and 1280 px
- [x] No console errors during the walkthrough
- [ ] Upload a language pack, then open Inventory and see it listed in development (end-to-end US5-7)
- [ ] Keyboard-only walkthrough of every primary flow (SC-005). Radix dialogs and native controls are keyboard
  operable, and tests use role/label queries, but no full manual keyboard pass has been done
- [ ] Screen reader pass (NVDA / VoiceOver): toasts and the banner are `role="status"`, and dialogs are labelled
- [ ] Contrast check of the `--success` / `--warning` badge tokens against WCAG 2.2 AA, in light and dark themes
- [ ] Cross-browser: Firefox, Safari, Edge

## 6. Results

### Latest `npm run verify`

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint, 0 warnings (also checked with `--deny-warnings`) |
| typecheck   | ✅      | `tsc -b`, strict, tests included |
| test        | ✅ 256/256 tests in 38 spec files passed | no skipped or focused tests |
| build       | ✅ entry chunk 138.8 kB gzip (budget 150 kB); section chunks 1.6–6.4 kB gzip; CSS 6.9 kB gzip | |

### Coverage (`npm run test:coverage`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| `src/app/` | 89.7% | 50.0% | 84.0% | 100.0% |
| `src/features/auth/` | 90.6% | 84.7% | 96.7% | 93.0% |
| `src/features/inventory/` | 94.4% | 81.0% | 96.7% | 94.3% |
| `src/features/languages/` | 97.6% | 96.3% | 100.0% | 98.6% |
| `src/features/manifests/` | 92.1% | 87.1% | 92.0% | 95.0% |
| `src/features/preview/` | 91.6% | 91.6% | 100.0% | 94.4% |
| `src/features/publish/` | 89.4% | 76.1% | 93.5% | 91.3% |
| `src/features/tokens/` | 89.5% | 83.3% | 83.9% | 93.8% |
| `src/features/upload/` | 94.2% | 89.1% | 93.9% | 98.3% |
| `src/features/users/` | 94.7% | 75.0% | 100.0% | 96.2% |
| `src/shared/api/` | 93.4% | 82.2% | 97.7% | 96.6% |
| `src/shared/hooks/` | 100.0% | 85.7% | 100.0% | 100.0% |
| `src/shared/lib/` | 100.0% | 95.5% | 100.0% | 100.0% |
| `src/shared/ui/` | 97.7% | 94.1% | 98.1% | 98.8% |
| **Total** | 93.11% | 84.18% | 95.35% | 95.79% |

The low `src/app/` branch figure comes from two small spots:
- the header's user-picture branch in `AppLayout.tsx`, because mock users have no picture;
- the default `url` of the `renderApp` test helper.

`main.tsx` (browser startup) is excluded from coverage. The re-export `index.ts` files and the type-only `CmsApi.ts`
report 0% by design.

## 7. Known Gaps & Risks

- **The real HTTP client is not implemented yet.** In `http` mode every call rejects with `NotImplementedError`, and
  shows an error in place of the section. The other agent owns this; `contracts/cms-api.md` lists the endpoint,
  envelope and error rules it must follow, including the `{error}` / `{message}` error bodies.
- **Behaviour differs slightly from the old admin page.**
  - Version notes are edited in a dialog instead of `prompt()`.
  - The pinned version of an "other" manifest entry is a select of stored versions instead of a free number input.
  - The preview frame fills the phone shape instead of scaling a fixed 390×845 viewport.
  - An icon that fails to load shows the play glyph at once, with no single retry.
- **Accessibility and contrast have no manual pass yet** (§5). The new `--warning` badge text on a 15% tint is the
  most likely to fall short of AA, so check it first.
- **React Router v8 is available** (8.4.0). This feature stays on v7.18 as the user asked; upgrading is a follow-up.
- **Mock-only clocks.** Delivery states come from the mock's simulated jobs. The real server's queued and targeted
  reconciliation states are modelled in `deliveryModel.ts` and unit-tested, but not exercised end to end.
- **Review stop skipped.** Principle VIII's human review of the spec and plan before implementation was waived by the
  user for this agent run (plan Complexity Tracking). Review happens on the task commits and the PR.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Claude (agent) for Miguel Felipe G Calo | 2026-09-30 | Ready for review |
| Reviewer  |      |      |          |
