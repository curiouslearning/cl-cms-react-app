# Test Plan: Small web screen fixes

**Feature**: `specs/077-web-screen-fixes/` | **Branch**: `077-web-screen-fixes` | **Date**: 2026-12-11
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: start-up failure page; retry on Content versions, Upload content and Users.
- US2: unsaved-edit guard on the sidebar, the navigation drawer and browser Back/Forward (schema builder, requirements
  builder).
- US3: the language form as a page of its own, with its return path.
- US4: corrected wording (MCP endpoint, sounds hint, rollback hint, "Language code is required", role names).
- US5: the picker's language list is not fetched on navigation; it refreshes on return to the tab.
- US6: README routes, operation count and file names.

### Out of scope

- Manifests and promote/demote wording: they belong to Git Issue #44.
- The API side: no API change is needed.

## 2. Test Approach

| Level                 | Tooling                                   | Location                                            |
| --------------------- | ----------------------------------------- | --------------------------------------------------- |
| Behavior (components) | Jest + React Testing Library + user-event | `*.spec.tsx` beside each changed page or component  |
| Whole app             | `renderApp` (MemoryRouter, mock API)      | `SchemaBuilderPage.spec.tsx`, `a11y.spec.tsx`        |
| Domain logic          | Jest (pure `model/` functions)            | `permissions.spec.ts`, `rollbackOutcome.spec.ts`, `languageRules.spec.ts` |
| Docs                  | Jest reading `README.md`                  | `src/app/docs.spec.ts`                              |
| Static analysis       | `tsc -b` (strict), oxlint                 | `npm run typecheck`, `npm run lint`                 |
| Build                 | Vite production build, start-up budget    | `npm run build`, `npm run size`                     |

**Environments**: Node v24.2.0, jsdom (automated). No manual browser pass was done (see §5).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | 1. Data layer can't be downloaded at start-up → "The CMS couldn't be loaded", Reload page | `RouteErrorPage.spec.tsx` → "replaces "Loading the CMS…" when the data layer could not be downloaded, offering a reload" | `RouteErrorPage.tsx` (`StartupFailure`), `main.tsx` | ✅ Pass (component; the `main.tsx` wiring is not run by a test) |
| US1 | 2. Other start-up failure → its message | `RouteErrorPage.spec.tsx` → "shows the message when the data layer failed for another reason" | `RouteErrorPage.tsx` | ✅ Pass |
| US1 | 3. Content versions retry | `InventoryPage.spec.tsx` → "offers to try again when the content versions fail to load (spec 077, US1)" | `InventoryPage.tsx` | ✅ Pass |
| US1 | 4. Upload content retry | `UploadPage.spec.tsx` → "offers to try again when the upload forms fail to load" | `UploadPage.tsx` | ✅ Pass |
| US1 | 5. Users retry | `UsersPage.spec.tsx` → "offers to try again when the users fail to load (spec 077, US1)" | `UsersPage.tsx` | ✅ Pass |
| US2 | 1–2. Sidebar asks; Cancel keeps the edits | `SideNav.spec.tsx` → "asks "Discard your changes?" before another section opens, and Cancel stays with the edits" | `SideNav.tsx`, `unsaved-changes.tsx` | ✅ Pass |
| US2 | 3. Discard opens the chosen page | `SideNav.spec.tsx` → "opens the chosen section when the person discards"; `SchemaBuilderPage.spec.tsx` → "asks before the sidebar leaves unsaved edits, as its own link does (spec 077, US2)" | `SideNav.tsx`, `SchemaBuilderPage.tsx` | ✅ Pass |
| US2 | 4. No edits → no dialog | `SideNav.spec.tsx` → "opens another section at once when nothing is unsaved"; `unsaved-changes.spec.tsx` → "does not ask when nothing is unsaved" | `unsaved-changes-context.ts` | ✅ Pass |
| US2 | 5. Back asks; Cancel stays, Discard goes back | `unsaved-changes.spec.tsx` → "asks before browser Back leaves unsaved edits, and Cancel keeps the page and its edits", "goes back when the person discards" | `unsaved-changes-context.ts` | ✅ Pass |
| US2 | 6. Saved edits → no question | `unsaved-changes.spec.tsx` → "does not ask once the edits are saved, and Back then leaves at once" | `unsaved-changes-context.ts` | ✅ Pass |
| US3 | 1. `/languages/new` is its own page | `LanguageForm.spec.tsx` → "is a page of its own: "Add language" is the only page heading and the list is not shown (spec 077, US3)" | `LanguageForm.tsx`, `routes.tsx` | ✅ Pass |
| US3 | 2. Edit page heading | `LanguageForm.spec.tsx` → "heads the edit page "Edit language — <code>" (spec 077, US3)" | `LanguageForm.tsx` | ✅ Pass |
| US3 | 3. Contributor gets "Not authorized" only | `LanguageForm.spec.tsx` → "gives a contributor on %s "Not authorized" as the only page heading, without the list (spec 077, US3)" | `routes.tsx` | ✅ Pass |
| US3 | 4. Return to the language's page | `LanguageForm.spec.tsx` → "returns to the language's page when opened from it, on Cancel and on save (spec 077, US3)" | `LanguageForm.tsx`, `LanguagePage.tsx` | ✅ Pass |
| US3 | 5. Return to the list otherwise | `LanguageForm.spec.tsx` → "returns to the list after saving an edit opened from the list (spec 077, US3)", "cancels back to the list" | `LanguageForm.tsx` | ✅ Pass |
| US3 | 6. Unknown code → "Language not found" | `LanguageForm.spec.tsx` → "says when the language does not exist" | `LanguageForm.tsx` | ✅ Pass |
| US4 | 1. `/api/mcp`, bearer only | `TokensPage.spec.tsx` → "names the MCP endpoint /api/mcp with a bearer token, and no x-api-key header (spec 077, US4)" | `TokensPage.tsx` | ✅ Pass |
| US4 | 2. Sounds hint points at the Library | `SegmentBuilder.spec.tsx` → "says when the language's letters have no sounds, pointing at the Library (spec 077, US4)" | `SegmentBuilder.tsx` | ✅ Pass |
| US4 | 3. Rollback hint names Upload content | `rollbackOutcome.spec.ts` → "sends a MISSING_FILES to the Upload content page, not the Library (spec 077, US4)" | `rollbackOutcome.ts` | ✅ Pass |
| US4 | 4. "Language code is required" | `languageRules.spec.ts` → "requires a display name, then a code for new languages"; `LanguageForm.spec.tsx` → "names the missing field and saves nothing" | `languageRules.ts` | ✅ Pass |
| US4 | 5. Role select in words | `UsersPage.spec.tsx` → "shows each role in words in the role select, saving the same values (spec 077, US4)"; `permissions.spec.ts` → "names each role in words, not its stored value (spec 077, US4)" | `UsersPage.tsx`, `permissions.ts` | ✅ Pass |
| US4 | 6. Account card role in words | `SidebarUserCard.spec.tsx` → "shows the name, the role and the initials when there is no picture" | `SidebarUserCard.tsx` | ✅ Pass |
| US5 | 1. No fetch on navigation | `LanguageSelector.spec.tsx` → "does not request the language list again when the person moves between pages (spec 077, US5)" | `CurrentLanguageProvider.tsx` | ✅ Pass |
| US5 | 2. Refresh on return to the tab | `LanguageSelector.spec.tsx` → "picks up a language added elsewhere when the person comes back to the tab (spec 077, US5)", "drops a language retired meanwhile when the person comes back to the tab, …" | `CurrentLanguageProvider.tsx` | ✅ Pass |
| US5 | 3. Refresh after an in-app change | `LanguagesPage.spec.tsx` → "drops a deleted language from the picker at once, without a navigation", "shows an added or renamed language in the picker" | `CurrentLanguageProvider.tsx` | ✅ Pass |
| US6 | 1. Routes are current | `docs.spec.ts` → "lists the routes the app has, with the old addresses as redirects" | `README.md` | ✅ Pass |
| US6 | 2. No operation count | `docs.spec.ts` → "gives no operation count that goes out of date" | `README.md` | ✅ Pass |
| US6 | 3. Named files exist | `docs.spec.ts` → "names only files and folders of this repository that exist" | `README.md` | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| `beforeunload` prompt kept | `unsaved-changes.spec.tsx` → "warns before the tab is closed or reloaded with unsaved edits" | ✅ |
| The page's own guarded link | `unsaved-changes.spec.tsx` → "asks before a guarded link leaves unsaved edits, and follows it on Discard" | ✅ |
| A failed picker refresh keeps the last list | `LanguageSelector.spec.tsx` → "keeps the last list when a refresh fails" | ✅ |
| Language form pages pass axe | `a11y.spec.tsx` → "the editor form at /languages/new", "… /languages/sw/edit" | ✅ |
| Sidebar item for the address already shown does not ask | Code path only (`SideNav.tsx` compares the path); no test | ⏳ Not automated |
| A retry that fails again shows the new error | Shared `LoadFailure` behaviour; not tested per page | ⏳ Not automated |
| Back pressed again while the question is open | Known limit (research R2); not held back | n/a |

## 5. Manual & Exploratory Checklist

Not done in this run: no browser was driven. To check by hand before sign-off:

- [ ] Schema builder: edit, press browser Back, Cancel, then Back and Discard (Chrome, Firefox, Safari)
- [ ] Sidebar and narrow-screen drawer ask with unsaved edits
- [ ] Start-up failure: block the data-layer chunk in DevTools and reload
- [ ] Keyboard-only and screen-reader pass of the language form page and the discard dialog

## 6. Results

### End-of-branch gate (the steps of `npm run verify` run one by one, Jest capped at two workers)

| Gate | Result | Notes |
| ---- | ------ | ----- |
| lint (`npm run lint`) | ✅ | 0 errors, 0 warnings (2 warnings in the first run fixed by T022) |
| typecheck (`npm run typecheck`) | ✅ | |
| test (`npx jest --coverage --maxWorkers=2`) | ✅ 5298/5298 tests, 246/246 suites | The first run had 2 failures (axe checks of the language form), fixed by T021 |
| build (`npm run build`) | ✅ | |
| size (`npm run size`) | ✅ 138.15 kB initial JS gzip | budget 150 kB |

### Coverage (`npx jest --coverage --maxWorkers=2`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| All files | 91.13% | 83.45% | 92.7% | 93.13% |
| `src/shared/ui/unsaved-changes.tsx` | 100% | 83.33% | 100% | 100% |
| `src/shared/ui/unsaved-changes-context.ts` | 93.61% | 92.59% | 83.33% | 100% |
| `src/app/pages/RouteErrorPage.tsx` | 88.88% | 95% | 100% | 88.88% |
| `src/features/languages/components/LanguageForm.tsx` | 98.71% | 92.85% | 100% | 98.46% |
| `src/features/current-language/components/CurrentLanguageProvider.tsx` | 97.56% | 76.92% | 100% | 100% |
| `src/features/auth/model/permissions.ts` | 90% | 90% | 100% | 87.5% |
| `src/app/layout/SideNav.tsx`, `src/features/upload/components/UploadPage.tsx` | 100% | 100% | 100% | 100% |

## 7. Known Gaps & Risks

- `src/main.tsx` wiring of `StartupFailure` is not run by a test (only the component is); check it by hand (§5).
- Requirements builder: guarded through the shared hook only; no whole-app test like the schema builder's.
- The page's own links ("Back to app") push a new entry, so history can keep one extra copy of the page after them.
- Back pressed twice quickly while the dialog is open is not held back (research R2).
- No independent QA agent pass has been run yet (Constitution Principle VIII).

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer |      |      |          |
| Reviewer  |      |      |          |
