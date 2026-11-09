# Test Plan: Language status (front end)

**Feature**: `specs/017-language-status/` | **Branch**: `017-language-status` | **Date**: 2026-11-09
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Jira**: [CLT-122](https://curiouslearning.atlassian.net/browse/CLT-122)
**Status**: Ready for sign-off (automated); the manual checks in section 5 are still to be done, and the UI has not yet run
against the real API (the backend, `cl-cms-express-api`, implements the same contract in parallel)

## 1. Scope

### In scope

- US1 to US4 of `spec.md` and FR-001 to FR-018: the Languages page (status chips, columns, note, row actions, retire
  confirmation, seed action), the add/edit form (script, direction, seeding), retired languages hidden from every picker,
  and the API client for the contract and its Addendum A (state config, typed `INVALID_TRANSITION`).

### Out of scope

- Per-language text direction in editors (every language text field already uses `dir="auto"`; research R6).
- "UI strings" count and "Native reviewed %" (no data source in the contract), blocking writes into retired languages.
- Pixel layout and media queries: jsdom has none (section 5). A real backend: the mock mirrors the contract; contract-shaped
  fixtures guard the HTTP client.

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Page and components | Jest + RTL + user-event, mock API | `src/features/languages/components/*.spec.tsx` |
| Model | Jest (pure functions) | `src/features/languages/model/*.spec.ts`, `src/shared/lib/stateConfig.spec.ts` |
| Hooks | Jest + RTL | `src/shared/hooks/{useStateMachine,usePickableLanguages}.spec.tsx` |
| API client | Jest, fake `fetch` with contract bodies | `src/shared/api/http/{languages,stateMachines,dto,createHttpApi}.spec.ts` |
| Mock API | Jest | `src/shared/api/mock/createMockApi.spec.ts` |
| Pickers | Jest, the whole app / pages | `current-language/components/LanguageSelector.spec.tsx`, `manifests/components/ManifestEditorPage.spec.tsx`, `apps/components/{ContentsTable,ContentFormPage}.spec.tsx`, `upload/components/UploadCards.spec.tsx`, `app/App.spec.tsx` (HTTP) |
| Accessibility | `jest-axe` (zero violations) | `LanguagesPage.spec.tsx`, `LanguageForm.spec.tsx`, `LanguageRowActions.spec.tsx` (dialog open) |
| Static analysis | `tsc -b` (strict), oxlint | `npm run typecheck`, `npm run lint` |
| Build and size | Vite build, chunk graph, 150 kB gate | `npm run build`, `npm run size` |

**Environments**: Node 22.23.3 (Docker `node:22.23.3-bookworm-slim`), jsdom (automated); desktop and phone browsers (manual).

## 3. Traceability Matrix

`LP` = `LanguagesPage.spec.tsx`, `RA` = `LanguageRowActions.spec.tsx`, `LF` = `LanguageForm.spec.tsx` (all in
`src/features/languages/components/`).

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| --- | --- | --- | --- | --- |
| US1.1 | Filter group with "All N" and one chip per state, All pressed | `LP` → "filters by status with one pressed chip at a time, counting every language"; `model/statusFilter.spec.ts` | `LanguageStatusFilter.tsx`, `statusFilter.ts` | Pass |
| US1.2 | Pressing a chip filters; All restores; keyboard toggles | `LP` → same, "reaches the chips with the keyboard and toggles them with Space" | `LanguageStatusFilter.tsx` | Pass |
| US1.3 | Row: name, native name, `code · script`, status chip, counts, games | `LP` → "lists languages with name, native name, code and script, status, completeness counts and game counts", "shows the status as text from the API config, not by colour alone" | `LanguagesPage.tsx` | Pass |
| US1.4 | A filter matching nothing shows a message | `LP` → "names a filter that matches nothing instead of an empty table" | `LanguagesPage.tsx` | Pass |
| US1.5 | Note under the table | `LP` → "says how word counts relate to the target under the table" | `LanguagesPage.tsx` | Pass |
| US1.6 | Load failure shows the error | `LP` → "shows a load failure in place of the table" | `LanguagesPage.tsx` | Pass |
| US2.1 | Actions come from `allowedTransitions`, named by the config | `RA` → "offers one action per allowed transition…", "builds the buttons from allowedTransitions, not from the status", "takes the action names from the config…" | `LanguageRowActions.tsx` | Pass |
| US2.2 | Activate runs at once, row and toast update | `RA` → "activates a language straight away…" | `LanguageRowActions.tsx` | Pass |
| US2.3 | Retire confirmation with the config text; focus in and back; Escape | `RA` → "asks before retiring…", "cancels the retirement with Escape", "retires after confirmation…" | `LanguageRowActions.tsx` | Pass |
| US2.4 | API refusal shown; stale row reloads (409 `INVALID_TRANSITION`) | `RA` → "shows the API message for a refused move and reloads the stale row…" | `LanguageRowActions.tsx` | Pass |
| US2.5 | Contributors see no actions | `RA` → "shows no actions to contributors"; `LP` → "is read-only for contributors" | `LanguagesPage.tsx` | Pass |
| US2.6 | No transitions, no buttons | `RA` → "builds the buttons from allowedTransitions, not from the status" | `LanguageRowActions.tsx` | Pass |
| US2.7 | Seed from template on drafts: counts toast, API 409 text | `RA` → "seeds a language in setup…", "shows the API text when the seed is refused…" | `LanguageRowActions.tsx` | Pass |
| US3.1 | Form fields, defaults, helper text, seed checkbox, button | `LF` → "offers Script … and Direction …", "says the code cannot be changed after creation…" | `LanguageForm.tsx` | Pass |
| US3.2 | Create as set up with script and direction | `LF` → "creates the language as set up with the chosen script and direction…" | `LanguageForm.tsx` | Pass |
| US3.3 | Seed right after create, counts reported | `LF` → "seeds from the English template right after a successful create…" | `LanguageForm.tsx` | Pass |
| US3.4 | Failed seed keeps the language and points at the row action | `LF` → "keeps the created language and reports a failed seed…" | `LanguageForm.tsx` | Pass |
| US3.5 | Edit: code disabled, script and direction saved, no seed box | `LF` → "edits names but not the code", "saves a changed script and direction when editing" | `LanguageForm.tsx` | Pass |
| US3.6 | Validation messages | `LF` → "names the missing field and saves nothing", "shows server errors inline" | `LanguageForm.tsx` | Pass |
| US4.1 | Pickers do not list retired languages | `LanguageSelector.spec.tsx` → "lists every pickable language…"; `ManifestEditorPage.spec.tsx` → "does not offer retired languages…"; `ContentsTable.spec.tsx`, `ContentFormPage.spec.tsx`, `UploadCards.spec.tsx` → "…hide retired…"; `usePickableLanguages.spec.tsx` | `usePickableLanguages.ts` and the pickers | Pass |
| US4.2 | Stored retired language falls back, stored value kept | `LanguageSelector.spec.tsx` → "falls back to English when the remembered language is retired…" | `CurrentLanguageProvider.tsx` | Pass |
| US4.3 | Existing record keeps its retired language as current value | `ManifestEditorPage.spec.tsx`, `ContentsTable.spec.tsx`, `ContentFormPage.spec.tsx` → "keeps a retired language…" | the pickers | Pass |
| US4.4 | Retiring the working language updates the picker, app falls back | `LanguageSelector.spec.tsx` → "drops a language retired meanwhile at the next navigation…"; `RA` → "retires after confirmation…" | `CurrentLanguageProvider.tsx` | Pass |
| US4.5 | API refuses a retired language for a manifest (409 shown) | `ManifestEditorPage.spec.tsx` → "shows the API refusal when the chosen language was retired meanwhile (409)" | `ManifestEditor.tsx` | Pass |
| FR-010 | Strict bodies: only the allowed keys, never `status` | `http/languages.spec.ts` → "sends script and direction on create and update, and only the keys the strict API accepts"; `createMockApi.spec.ts` → "…refuses unknown keys and values" | `http/languages.ts` | Pass |
| FR-014 | Client matches the contract (list filter, status POST, seed POST, `_states`) | `http/languages.spec.ts`, `http/stateMachines.spec.ts`, `http/dto.spec.ts`, `http/createHttpApi.spec.ts` | `http/*` | Pass |
| FR-015 | Mock mirrors the contract | `createMockApi.spec.ts` (state config, transitions, seeding, manifests, delete text) | `mock/*` | Pass |
| FR-017 | Config hook cached per session; failures not cached | `hooks/useStateMachine.spec.tsx`; `lib/stateConfig.spec.ts` | `useStateMachine.ts` | Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| Missing `counts` members decode as 0; unknown status, script or direction is a decode error | `http/dto.spec.ts` | Pass |
| The config renames a state or an action | `LP` → "follows the config…", `RA` → "takes the action names from the config…", `statusFilter.spec.ts` | Pass |
| Config cannot be loaded: pickers keep working on every language; with no pickable state nothing is offered and no request is made | `usePickableLanguages.spec.tsx` → "falls back to every language…", "returns nothing, without asking for languages…", "shows the error when even the fallback list cannot be loaded"; `LanguageSelector.spec.tsx` → "keeps working on every language when the state config cannot be loaded" | Pass |
| A state stops being pickable | `usePickableLanguages.spec.tsx` → "follows the config, not a fixed list…" | Pass |
| Seeding twice creates nothing the second time | `createMockApi.spec.ts`, `RA` → "seeds a language in setup…" | Pass |
| A move is refused because the row was stale | `RA` → "shows the API message for a refused move…" | Pass |
| Seed button's name starts with its visible text (WCAG 2.5.3) | `RA` → "names the seed action by its visible text first…" | Pass |
| A working button keeps focus and ignores a second click (`aria-disabled`, WCAG 2.4.3); it looks busy, not disabled | `RA` → "keeps focus on a button that is working…"; `shared/ui/button.spec.tsx` → "looks busy, not disabled…" | Pass |
| A double click on Retire opens one confirmation | `RA` → "opens one confirmation, however often Retire is clicked…" | Pass |
| Focus after a change: Edit link when the button went away; seed button kept; filter group when the row leaves the filter | `RA` → "puts focus back in the row…", "keeps focus on the seed button…", "moves focus to the status filter…" | Pass |
| A chip click after a change, or after a failed reload, never moves focus | `LP` → "does not move focus when a chip is clicked after a change…", "drops the focus request when the reload fails…" | Pass |
| Chips are named by their visible text `<label> (<n>)`; the group says what it filters | `LP` → "filters by status with one pressed chip at a time…" | Pass |
| A retired language shows its real name, as `Name (code)`, in app contents, the content form and the manifest editor | `ContentsTable.spec.tsx` → "shows a retired language's real name…", "keeps a retired language as the filter value…"; `ContentFormPage.spec.tsx`; `ManifestEditorPage.spec.tsx`; `hooks/useLanguageNames.spec.tsx` | Pass |
| The content form opens even when the language names cannot be loaded | `ContentFormPage.spec.tsx` → "still opens the editor when the language names cannot be loaded…" | Pass |
| The seed action follows the config's initial state; an unknown status is grey | `RA` → "offers the seed action in the config's initial state…"; `model/statusTone.spec.ts` | Pass |
| The languages page can retry the list and the config together; an empty status filter asks for all | `LP` → "retries both the list and the config…"; `http/languages.spec.ts` → "asks for every language when the status filter is empty…" | Pass |

## 5. Manual & Exploratory Checklist

- [ ] Keyboard-only: tab to the status chips, toggle with Space; open Retire, Escape closes it and focus returns to the row action
- [ ] Screen reader announces the "Filter languages by status" group, pressed state of each chip, and the confirm dialog title and text
- [ ] Colour contrast of the three status chips (amber, green, grey) in light and dark themes
- [ ] Responsive layout at 360px, 768px and 1280px: the table scrolls inside its container, the row actions wrap
- [ ] Against the real API once it ships: list with `?status=draft,active`, `_states`, status POST, seed POST, 409 texts

## 6. Results

### Latest `npm run verify` (Docker `node:22.23.3-bookworm-slim`, jest `--maxWorkers=3`)

| Gate | Branch `017-language-status` (655db1c, QA run) | `main` baseline (0f774b6) |
| --- | --- | --- |
| lint | Pass (oxlint 0 warnings, 0 errors) | Pass |
| typecheck | Pass (`tsc -b`, strict) | Pass |
| test | 4554 of 4555 pass (219 of 220 suites); 1 load timeout, below | 4408 of 4409 pass (211 of 212 suites); 1 timeout, below |
| build | Pass | not rerun (jest failed first) |
| size | Pass: initial JS 137.63 kB gzip (budget 150 kB) | not rerun |

Branch timeout: `focus.spec.tsx` (the `/inventory` test), a load timeout; it passes when run alone. An earlier branch run at b280991 had 7 load
timeouts (`app/a11y.spec.tsx` 3, `apps/editor/DocumentForm.spec.tsx` 3, `apps/components/ContentFormPage.spec.tsx` 1); `DocumentForm.spec.tsx`
passed 17/17 alone, and the `a11y.spec.tsx` "language library" block passes 17/17 when filtered with `-t`. Which heavy suite times out varies
with machine load.

Baseline on `main`: the one failure is `a11y.spec.tsx` › language library › "the delete confirmation and the referenced-letter notice"
(a timeout in a 660 s file). **`a11y.spec.tsx` timeouts are therefore pre-existing on this machine**; the branch run had more of them, but the
load differed between runs, so it does not show that the branch makes them worse.

### Coverage (`npm run test:coverage` scoped to this feature)

| Scope | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| `src/features/languages/components/` | 99.27% | 89.7% | 100% | 100% |
| `src/features/languages/model/` | 100% | 100% | 100% | 100% |
| `src/shared/hooks/` | 100% | 90% | 100% | 100% |
| `src/shared/lib/stateConfig.ts` | 100% | 100% | 100% | 100% |

## 7. Known Gaps & Risks

- Heavy suites (`app/a11y.spec.tsx`, `apps/editor/DocumentForm.spec.tsx`, `apps/components/ContentFormPage.spec.tsx`) time out when
  the machine is loaded. `a11y.spec.tsx` timeouts also happen on `main` (section 6); this is load, not behaviour, and is not new to this feature.
- The mock's language fixtures changed (a draft "zu" and a retired "bn" language, no Description column on the page).

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
