# Test Plan: UI text page

**Feature**: `specs/043-ui-text/` | **Branch**: `issue-43` | **Date**: 2026-12-10
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (after CI on the pull request)

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: importing the parent app's English file (preview, refusals), adding an English string by hand.
- US2: translating with placeholders and spaces kept, recordings, the API's refusal to delete an English string with
  translations.
- US3: the states (Missing, Draft, Out of date, Approved), the filter, approving a draft and an out-of-date translation.
- US4: the audit and its counts that open a language's strings.
- US5: downloading a language's file, byte for byte.
- US6: contributors read only.
- The client (`uiTexts`), the mock's rules, snapshot items of type `ui_text`, the route, menu item, top bar and prefetch.

### Out of scope

- The API's own rules and its tests: the API repo's `specs/043-ui-text/` (its TESTSPEC lists them).
- Getting the downloaded file into the parent app: a developer copies it into the app's repository.

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event, jest-axe | `src/features/ui-text/components/UiTextPage.spec.tsx` (the page with its dialogs and audit) |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/ui-text/model/uiText.spec.ts`      |
| Client                     | Jest, `fakeFetch`                               | `src/shared/api/http/uiTexts.spec.ts`, `libraryDto.spec.ts`, `createHttpApi.spec.ts`, `uploads.spec.ts` |
| Mock                       | Jest                                            | `src/shared/api/mock/uiTexts.spec.ts`            |
| App level                  | Jest, jest-axe                                  | `a11y`, `navLabels`, `breadcrumbs`, `prefetch`, `permissions`, `SideNav`, `TopBar` specs |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build and size             | Vite production build, `scripts/initial-js.mjs` | `npm run build`, `npm run size`                  |

**Environments**: Node 22 in `node:22-bookworm-slim` with `CI=true`, jsdom (automated). Manual: see §5.

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| ----- | -------------------- | --------------------- | ----------- | ------ |
| US1 | AC1 empty page, preview saves nothing, import in the file's order with spaces kept | `UiTextPage.spec.tsx` → "starts empty, previews the English file without saving, then imports it in the file’s order with the spaces kept" | `UiTextPage.tsx`, `ImportDialog.tsx` | ✅ Pass |
| US1 | AC2 a file that isn't JSON or isn't keys and texts | → "says why a file can’t be imported, and imports nothing"; `uiText.spec.ts` → "refuses %s, saying what to choose" | `ImportDialog.tsx`, `model/uiText.ts` | ✅ Pass |
| US1 | AC3 a string added by hand goes last | → "adds an English string by hand at the end of the list" | `UiTextDialog.tsx` | ✅ Pass |
| US2 | AC1 each English string beside its translation or "Not translated" | → "shows each English string beside the language’s translation"; `uiText.spec.ts` → "pairs each English string with its translation, in the English order" | `UiTextPage.tsx`, `model/uiText.ts` | ✅ Pass |
| US2 | AC2 placeholder and leading space kept, then a recording | → "translates a string keeping its placeholder and spaces, then adds a recording to it" | `UiTextDialog.tsx` | ✅ Pass |
| US2 | AC3 deleting an English string with translations is refused | → "shows the API’s refusal when an English string with translations is deleted" | `UiTextDialog.tsx` | ✅ Pass |
| US3 | AC1 states as words on chips, filter with counts | → "shows each translation’s state and filters the list by it"; `uiText.spec.ts` → "gives every state a label and a tone, …", "reads ?show= as one of the states, …" | `UiTextPage.tsx`, `model/uiText.ts` | ✅ Pass |
| US3 | AC2 Approve waits for a saved edit; approved with who and when | → "approves a draft, once an edit to it is saved" | `UiTextDialog.tsx` | ✅ Pass |
| US3 | AC3 out of date shows the English it was written for; Approve as is | → "shows an out-of-date translation with the English it was written for, and approves it as is" | `UiTextDialog.tsx` | ✅ Pass |
| US4 | AC1 the audit's languages and counts open the strings in that state | → "audits the languages and opens a language’s strings showing what needs work" | `UiTextAuditPanel.tsx` | ✅ Pass |
| US4 | AC2 another language in the header shows all its strings | → "shows every string again when another language is picked in the header" | `UiTextPage.tsx` | ✅ Pass |
| US5 | AC1 the file saved as sent; for contributors too | → "downloads the language’s file for the app, for contributors too"; `http/uiTexts.spec.ts` → "approves, reads the audit, and downloads a language’s file exactly as sent (piece 2)" | `UiTextPage.tsx`, `http/uiTexts.ts` | ✅ Pass |
| US6 | AC1 contributors read, no import, add or edit buttons | → "read the strings but get no import, add or edit buttons" | `UiTextPage.tsx` | ✅ Pass |
| all | FR-001, FR-002, FR-015 menu, picker, lazy page | `SideNav`, `permissions`, `TopBar`, `navLabels`, `breadcrumbs`, `prefetch` specs; the size gate | `permissions.ts`, `TopBar.tsx`, `routes.tsx` | ✅ Pass |
| all | SC-002 no accessibility violations | → "has no accessibility violations, with the list and the import preview", "… on the states, the review and the audit"; `a11y.spec.tsx` `/ui-text` for every role | all | ✅ Pass |
| all | FR-012 client | `http/uiTexts.spec.ts` (6), `createHttpApi.spec.ts`, `uploads.spec.ts` | `src/shared/api/http` | ✅ Pass |
| all | FR-013 mock | `mock/uiTexts.spec.ts` (11) | `src/shared/api/mock/uiTexts.ts` | ✅ Pass |
| all | FR-014 snapshot items | `libraryDto.spec.ts` → "reads an item of the parent app UI text next to the library types", "still refuses an item of an unknown type" | `http/libraryDto.ts` | ✅ Pass |

Red before green: on `main`'s tree, T001's new cases fail (12 of 34 tests in `http/uiTexts.spec.ts`, `mock/uiTexts.spec.ts` and `http/libraryDto.spec.ts`); on T001's tree, T002's page and model specs can't load their modules and the `SideNav` and `permissions` specs fail.

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| ---- | ---------- | ------ |
| No English UI text yet, on English | `UiTextPage.spec.tsx` → "starts empty, …" | ✅ |
| A state filter with no strings | `UiTextPage.spec.tsx` → "shows every string again when …" ("No out of date strings in Swahili.") | ✅ |
| A file with keys that look like numbers, spaces at the ends | `uiText.spec.ts` → "reads the English file as keys and texts, keeping spaces and the file order" | ✅ |
| Placeholders written as `{place holder}` or `{ x }` | `uiText.spec.ts` → "finds the placeholders the app fills in, each once, in order" | ✅ |
| A state the client doesn't know | `http/uiTexts.spec.ts` → "refuses a UI text whose state it doesn’t know" | ✅ |
| No English yet, on another language; the audit before any English | Not automated (§7) | ⏳ |
| No language to translate into ("No languages to translate into yet.") | Not automated (§7) | ⏳ |
| A failed load with "Try again"; the picker loading, failing or empty | Not automated on this page (§7) | ⏳ |

## 5. Manual & Exploratory Checklist

The pieces were tried with Bernhard in the browser on 2026-12-09 and 2026-12-10 (the dev server on 5712 against the
API on 5713, signed in as the mock admin). Not run for this plan:

- [ ] Keyboard only: the tabs, the filter, the import and string dialogs, Approve, the audit's count buttons
- [ ] Screen reader: the state chips, the import preview, the toasts
- [ ] Contrast of the state chips in light and dark themes
- [ ] Layout at 360px: the strings table and the audit
- [ ] Cross-browser: Chrome, Firefox, Safari, Edge (latest)
- [ ] Against test's API once both pull requests are deployed

## 6. Results

Gates of T002 on 2026-12-10 at `3300107`, in `node:22-bookworm-slim` with `CI=true` (the steps of `npm run verify`, then
`npm run test:coverage`):

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint: 0 warnings, 0 errors |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅ 5257 passed, 5257 total | 244 passed, 244 total |
| build       | ✅      | `vite build` |
| size        | ✅      | 138.04 kB  initial JS, Vite's gzip sizes (budget 150 kB) |

### Coverage (`npm run test:coverage`)

| Scope | Statements | Branches | Functions | Lines |
| ----- | ---------- | -------- | --------- | ----- |
| `...atures/ui-text` | 0% | 0% | 0% | 0% |
| `.../ui-text/model` | 97.29% | 84.21% | 92.85% | 100% |
| `uiText.ts` | 97.29% | 84.21% | 92.85% | 100% |
| `uiTexts.ts` | 100% | 50% | 100% | 100% |
| `uiTexts.ts` | 97.59% | 86.99% | 100% | 100% |
| All files | 91.03% | 83.42% | 92.57% | 93.04% |

## 7. Known Gaps & Risks

- Three edge cases have no test of their own on this page (§4): another language before any English, the audit
  without a language to translate into, and a failed load. They reuse the Library page's states.
- The HTTP fixtures follow the API's contract by hand; no test compares them with the API's `docs/openapi.yaml`
  (TESTSPEC §35).
- Manual checks (§5) were not run for this plan.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Bernhard Cena | | |
| Reviewer  |      |      |          |
