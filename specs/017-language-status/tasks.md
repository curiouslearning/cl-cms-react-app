# Tasks: 017-language-status

**Jira**: [CLT-122](https://curiouslearning.atlassian.net/browse/CLT-122) · **Input**: [spec.md](spec.md),
[plan.md](plan.md), [research.md](research.md), [contracts/language-status-contract.md](contracts/language-status-contract.md).
Front end only; the back end implements the same contract in parallel.

Branch `017-language-status` from `main`. One commit per task: its tests (written first, seen failing), its code and its `[X]`;
`npm run verify` passes before each (run in Docker: `node:22.23.3-bookworm-slim`, repo mounted). Subject
`<type>(017-language-status): <TaskID> <summary>`, body `Spec: specs/017-language-status/tasks.md#<TaskID>`, trailer
`Refs: CLT-122`. `[P]` tasks touch different files and may be built in parallel, but each is its own commit, in order.

## Phase 1: Spec

- [X] T001 Spec artifacts: `spec.md`, `plan.md`, `research.md`, `contracts/language-status-contract.md`, `tasks.md` (one `docs(017-language-status)` commit)

- [X] T012 Spec update: contract Addendum A (state config, typed `INVALID_TRANSITION`) and the orchestrator's decisions applied to spec, plan, research and tasks (one `docs(017-language-status)` commit, da7f01d; the subject says T012 although the line was added after)

## Phase 2: API client (foundation)

- [X] T002 Language fields end to end: `types.ts` (`LanguageStatus`, `LanguageScript`, `LanguageDirection`, `LanguageCounts`, `LanguageQuery`,
      (no picker constant: pickable states come from the config, T011); `Language` gains `status`, `allowedTransitions`, `script`, `direction`, `counts`; `LanguageInput` gains optional `script`,
      `direction`), `CmsApi.list(query?)`, decoders in `dto.ts` (`counts` members default 0, unknown status/script/direction rejected), `http/languages.ts`
      (`?status=a,b` only when given; create sends `script`/`direction` and never `status`; PATCH sends them), mock records with `status` (`'active'` for the existing
      fixtures plus one draft and one retired language), `script`, `direction`, `counts` derived from the mock library, `list` status filter (400 on unknown),
      create as `draft` with defaults and script/direction validation; fix every spec and fixture reading `Language`; specs `dto.spec.ts`, `languages.spec.ts`, `createMockApi.spec.ts`
- [X] T003 Transitions and seeding: `LanguagesApi.setStatus(code, status): Promise<Language>` and `seedFromTemplate(code): Promise<SeedResult>`; `http/languages.ts`
      (`POST /status` body `{status}`, `POST /seed-from-template`; 404/400/409 through the transport with the API message); mock: the contract's state machine
      (five pairs, 409 `Cannot change language "<code>" from <from> to <to>`, editor role, 404), seeding rules (live `en` words with gloss and `template` tag and
      sentences, skip existing texts, nothing for `en` itself or a missing `en`, 409 `Language "<code>" is not in setup` when not draft), DELETE 409 text ending
      `; retire it instead`, manifest create/`langCode` change to a retired language 409 `Language "<code>" is retired`; specs `languages.spec.ts`, `createMockApi.spec.ts`

- [X] T011 State config (Addendum A2): `StateMachineConfig` type; `CmsApi.stateMachines.get(path)`; `http/stateMachines.ts` (+ decoder, spec); mock config for `/api/languages/_states` (the contract's seeded labels, `pickable`, `confirm`) from which the mock's `allowedTransitions` derive, 404 for other paths; the mock's `setStatus` throws the typed 409 `INVALID_TRANSITION` with `details { from, to, allowed }` and 400 for an unknown status (Addendum A1, replaces the plain 409 of T003); `src/shared/hooks/useStateMachine.ts` (cached per API instance, failed loads evicted, spec) and pure `shared/lib/stateConfig.ts` helpers (+ spec); `ApiError` keeps `code` and `details` if it does not

## Phase 3: Pickers hide retired languages (US4; P2)

- [X] T004 (after T011) Shared selector and global picker: `src/shared/hooks/usePickableLanguages.ts` (+ spec) over the config's `pickable` states (`list({ status })`), no hardcoded statuses;
      `CurrentLanguageProvider` uses the same query; `pickLanguage` falls back to English then the first pickable language without overwriting the stored value;
      specs `CurrentLanguageProvider`/`LanguageSelector.spec.tsx` (retired not listed, stored retired falls back, picker refreshes after `refreshLanguages`)
- [X] T005 [P] Manifest pickers: `ManifestEditorPage` loads pickable languages, `ManifestEditor` keeps the manifest's current retired value as the only extra option (D7),
      `LanguageChecklist` stays keyed by the manifest's `langCode`; specs `ManifestEditorPage.spec.tsx`, `ManifestEditor` and `LanguageChecklist.spec.tsx` (retired hidden, current kept, API 409 message shown)
- [X] T006 [P] App-contents and upload pickers: `ContentsTable`, `ContentFormPage`, `UploadPage` use `usePickableLanguages` (current/selected retired value kept); specs for each

## Phase 4: Languages page and form (US1, US2, US3; P1)

- [X] T007 Language form: Script and Direction selects (defaults Latin/LTR), code helper text "Cannot be changed after creation", the create-only checkbox
      "Seed asset lists from the English template" (seed after create, toast with counts, failure toast keeps the language), submit "Create language" / "Save changes";
      `languageRules.ts` option lists and `seedSummary`; specs `LanguageForm.spec.tsx`, `languageRules.spec.ts` (US3 scenarios 1 to 6, jest-axe)
- [X] T008 (after T011) Languages page table and status filter: `statusFilter.ts` (+ spec), `LanguageStatusFilter` toggle group (one chip per configured state plus All, labels from the config; seeded: "All N · Active N · In setup N · Retired N"), status chip label from the config, new columns
      (Language with `code · script`, Status chip with text, Letters, Phonemes, Words, Sentences, games, Actions), the library note, empty-state for an empty filter;
      `LanguagesPage.spec.tsx` (US1 scenarios 1 to 6, keyboard on the group, jest-axe)
- [X] T009 (after T011) Row actions and retire confirmation: `LanguageRowActions` (Edit, one button per `allowedTransitions` entry with label and `confirm` text from the config transition, a "Seed from template" action for `draft` rows calling `seedFromTemplate` with a counts toast and the API's 409 text, Delete with the
      "Retire it instead" hint), a transition with `confirm` via `useConfirm`, success toast + `reload()` + `refreshLanguages()`, error toast + reload (a 409 `INVALID_TRANSITION` shows the API message and reloads); the failed-seed toast after create (T007) mentions the row action;
      specs `LanguageRowActions.spec.tsx` and `LanguagesPage.spec.tsx` (US2 scenarios 1 to 6, focus into and back from the dialog, contributor read-only, jest-axe with the dialog open)

## Phase 5: Delivery

- [X] T010 Delivery: `CHANGELOG.md` under `## [Unreleased]` linking the spec folder, `specs/017-language-status/test-plan.md` from the template (every acceptance scenario,
      coverage, `verify` results), copy of the contract notes if the API changed meanwhile; final `npm run verify` and `npm run smoke:prod` if a browser is available

## Phase 6: Review round 1 (code review: frontend and accessibility)

- [X] T018 Spec update: tasks T013 to T017 added (docs commit 031cfd7; its subject says T018 although this line was added after)

- [X] T013 Fix T009 (a11y): in `LanguageRowActions.tsx` the Seed button's accessible name starts with its visible text (`Seed from template for <code>`, WCAG 2.5.3); the move and seed buttons use `aria-disabled` plus a handler guard instead of `disabled`, so focus stays on them (WCAG 2.4.3); after a successful move or seed, if the row is no longer in the filtered list, focus moves to the status filter group (named, `tabIndex=-1`); specs: row stays, row disappears under an active filter, names
- [X] T014 Fix T005/T006 (names): shared cached `loadLanguageNames(api)` and `useLanguageNames()` over the unfiltered `api.languages.list()` (code to display name); `ContentsTable`, `ContentFormPage` and `ManifestEditor` use it for every name lookup (a retired language shows its real name); pickers still offer only pickable languages plus the current value, shown by name; `usePickableLanguages` removed when unused outside its spec (`loadPickableLanguages` stays); specs
- [X] T015 Fix T009/T008 (config over literals): the Seed action shows when `language.status === config.initial` (no `SEEDABLE`); `STATUS_TONE` falls back to grey for a status without a tone; specs
- [X] T016 Fix T004/T008 (resilience): `LanguagesPage` shows `LoadFailure` with a Retry that reloads both the list and the config; `loadPickableLanguages` and `CurrentLanguageProvider` fall back to the unfiltered list when the config cannot be loaded, and return `[]` without calling the API when no state is pickable; http `languages.list` omits `?status=` for an undefined or empty array and encodes each value (`status.map(encodeURIComponent).join(',')`); specs
- [X] T017 Fix T008 (a11y): filter chip text is `<label> (<n>)` with the accessible name `<label>, <n> languages`; specs
- [X] T019 Fix T017 (a11y): the filter chips drop their separate `aria-label`, so the accessible name equals the visible text `<label> (<n>)` (WCAG 2.5.3); the group is named "Filter languages by status"; FR-001 and the test plan updated (branch and `main` baseline numbers)
- [X] T020 Polish after re-review: the focus effect runs only when the list changes (filter read from a ref, request dropped when a reload fails, Edit link found by `data-language-edit`); the shared Button styles `aria-disabled` (dimmed, default cursor); `move` holds its guard through the confirmation; `ContentFormPage` no longer waits for the language names; the manifest editor's retired option reads `Name (code)`; test plan updated with QA's numbers and the T013 to T020 rows
