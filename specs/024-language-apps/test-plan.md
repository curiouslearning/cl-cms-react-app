# Test Plan: Language page with an Apps tab

**Feature**: `specs/024-language-apps/` | **Branch**: `claude/clt-214-language-apps-3950c7` | **Date**: 2026-11-30
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (human review)

> Generated when T002 to T007 and the review's fixes T010 to T016 were complete (T009).

## 1. Scope

### In scope

- US1: the language page (`/languages/:code`) opened from the list, the Apps and Details tabs, each row's content and
  problems, the Removed section, the notices (no visible app, draft or retired), the empty state, the Publish note, the
  load failure, a deleted or unknown language, the read-only list.
- US2: on/off, remove with confirm, re-add, rollback on a failed save.
- US3: inline title edit (Enter, blur, Escape, empty, unchanged) and Reset.
- US4: Move up / Move down, drag and drop, one order call per move, the announcement, focus.
- The `languageApps` client over HTTP and in the mock.

### Out of scope

- What the API does with overrides (its CLT-213 scenarios), and Publish using them (CLT-209/211).
- Version and "edited by/when" (CLT-143); delete version and the cacheable toggle (CLT-215).

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (page) | Jest + React Testing Library + user-event + jest-axe, through the real app shell and the mock API | `src/features/languages/components/LanguagePage.spec.tsx`, `LanguageAppsTab.spec.tsx`, `LanguagesPage.spec.tsx` |
| Domain logic | Jest (pure functions) | `src/features/languages/model/appOrder.spec.ts`, `appRows.spec.ts`, `problemText.spec.ts` |
| Client | Jest with a fake `fetch` | `src/shared/api/http/languageApps.spec.ts`, `createHttpApi.spec.ts` |
| Mock | Jest | `src/shared/api/mock/languageApps.spec.ts` |
| App-wide accessibility | jest-axe for each role | `src/app/a11y.spec.tsx` (`/languages/sw` for contributor, user, admin) |
| Static analysis, build, size | `tsc -b`, oxlint, Vite, `scripts/initial-js.mjs` | `npm run verify` |
| Manual / exploratory | Browser + assistive tech | §5 |

Drag and drop uses `fireEvent` for the browser's drag events (user-event has none; Constitution III allows it then).

## 3. Traceability Matrix

`LP` = `LanguagePage.spec.tsx`, `AT` = `LanguageAppsTab.spec.tsx`, `LS` = `LanguagesPage.spec.tsx`, `AO` =
`appOrder.spec.ts`, `AR` = `appRows.spec.ts`, `PT` = `problemText.spec.ts`, `HL` = `http/languageApps.spec.ts`, `ML` =
`mock/languageApps.spec.ts`.

| Ticket AC / story | Acceptance criterion | Spec file → test name | Target | Status |
| --- | --- | --- | --- | --- |
| AC1, US1-1 | Open from the list; Apps tab lists every app with a lang pack | LP → "opens from the languages list on the Apps tab (AC1)"; LS → "links each language's name to its page, for every role (spec 024, AC1)"; AT → "lists every app that has a lang pack in the language (AC1)"; ML → "lists one app per lang pack …" | `LanguagePage.tsx`, `LanguagesPage.tsx`, `LanguageAppsTab.tsx` | ✅ |
| AC2, US1-2 | Icon, title (default/edited), engine and book, pack versions, state, problems in plain words | AT → "shows the title, engine and book, the pack versions that go live and the state (AC2)", "marks an edited title with its default (AC2)", "says why an app can not be published, in plain words (AC2)", "names a missing game runtime and the engine ZIP to upload (AC2)", "shows the icon, or a placeholder when the app has none"; PT → every code; AR → "writes the pack versions engine, book, language", "labels the state …" | `LanguageAppRow.tsx`, `problemText.ts`, `appRows.ts` | ✅ |
| AC3, US2-1 | Off and on; off stays in place with title and order | AT → "turns an app off: it stays in its place, greyed and marked "Off", and the state is saved (AC3)", "turns an off app on again (AC3)" | `LanguageAppsTab.tsx` | ✅ (greyed: styling, §5) |
| AC4, US2-2..4 | Remove after a confirm saying it stays out; Removed section; Re-add | AT → "asks before removing, and cancelling changes nothing (AC4)", "removes an app after the confirm: it shows in "Removed" with Re-add, which gets focus (AC4)", "re-adds a removed app: it is back in the list, on (AC4)", "shows removed apps in a "Removed" section" | `LanguageAppsTab.tsx` | ✅ |
| AC5, US3-1..4 | Inline title; empty restores the default; Escape; Reset | AT → "saves an edited title, trimmed, on Enter …", "saves when the field loses focus", "restores the default title when the field is emptied (AC5)", "cancels on Escape and sends nothing …", "resets an app with overrides …", "shows the reset at once, before the API answers (FR-017)"; ML → title and reset cases | `LanguageAppRow.tsx`, `LanguageAppsTab.tsx` | ✅ |
| AC6, US4-1..4 | Reorder by buttons and drag; one call | AT → "moves an app down with one order call naming every app not removed, announces it and keeps focus (AC6)", "moves an app up, by keyboard alone (AC6, SC-002)", "makes Move up unavailable on the first app and Move down on the last", "moves an app by dragging it onto another row, in one order call (AC6)", "moves an app up by dropping it on a row above", "sends nothing when an app is dropped on its own row", "keeps focus on Move down while the order is saved, not only after (US4-4)"; AO → all; ML → order cases; HL → "saves the whole order in one PUT …/apps/order" | `LanguageAppsTab.tsx`, `appOrder.ts` | ✅ |
| AC7, US1-3 | 0 visible apps: not published until one is | AT → "says the language will not be published until one app is visible (AC7)", "has no "not published" notice while an app is visible" | `LanguageAppsTab.tsx` | ✅ |
| AC8, US1-4 | Draft or retired notice; the list still works | AT → "says a %s language (%s) is not published in that status (AC8)", "keeps the list working for a draft language (AC8)" | `LanguageAppsTab.tsx` | ✅ |
| AC9, US1-5 | No lang packs: empty state linking to Upload | AT → "links to the Upload page when the language has no lang packs (AC9)" | `LanguageAppsTab.tsx` | ✅ |
| AC10, US2-5, US3-5, US4-5 | Failed save: undone on screen, error shown | AT → "undoes the change on screen and shows the error when the save fails (AC10)", "puts the old title back …", "puts the old order back …", "undoes the reset on screen …", "puts a removed app back with the error and focus on Remove …", "keeps a removed app in "Removed" with the error and focus on Re-add …", "keeps a reset the server made when reading the list afterwards fails … (SC-003)" | `LanguageAppsTab.tsx` | ✅ |
| AC11, US1-7 | Read-only for non-editors | AT → "gives contributors a read-only list: no switch, Remove or Re-add (AC11)", "gives contributors no title field and no Reset (AC11)", "gives contributors no Move buttons and no dragging (AC11)"; LP → Details without "Edit language"; ML → contributor 403 | `LanguageAppRow.tsx` | ✅ |
| AC12, US1-6 | Changes go live after Publish, with a link | AT → "says changes go live only after Publish, with a link to it (AC12)" | `LanguageAppsTab.tsx` | ✅ |
| AC13, FR-021 | Component tests per state; axe passes | AT → the "has no accessibility violations …" cases (problems and notices, controls with off and removed apps, the title field) and the confirm; LP → both tabs; `a11y.spec.tsx` → `/languages/sw` for each role | — | ✅ |
| US1-8 | Load failure and Try again | AT → "shows a load failure and loads the list on "Try again"" | `LanguageAppsTab.tsx` | ✅ |
| US1-9 | Details tab; edit link for editors | LP → "shows the Details tab with the language and, for editors, a link to the edit form", "opens the Details tab from its link, without the edit link for contributors" | `LanguagePage.tsx` | ✅ |
| WCAG 2.5.3 | Switch label in its name | AT → "shows the first word of the switch name as its visible label (WCAG 2.5.3)" | `LanguageAppRow.tsx` | ✅ |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| Unknown problem code, or a known code with changed fields | HL → "keeps a problem code it does not know …", "keeps a known problem code with unexpected fields as an unknown one …"; PT → "Can't be published (…)" | ✅ |
| App key with `:` in the path | HL → "sets the state … the app key encoded" | ✅ |
| Malformed list answer | HL → "rejects a malformed answer" | ✅ |
| A second change while a save runs | AT → "shows the change at once, while the save runs, and ignores a second change meanwhile" | ✅ |
| The language deleted after the page loaded (404) | AT → "says the language no longer exists when the app list answers 404" | ✅ |
| Unknown code in the address | LP → "says "Language not found" for an unknown code" | ✅ |
| Moving to another language while a save runs | AT → "never shows one language's save on another language's page" | ✅ |
| `/languages/new` and `/languages/:code/edit` still reach the form | LP → "keeps the add and edit forms on their own routes", "keeps /languages/new on the add form, not a language page" | ✅ |
| A row being renamed can't be dragged | AT → "does not make a row draggable while its title is edited" | ✅ |
| Order that misses, repeats or names unknown/removed apps (mock as the API) | ML → "refuses an order that misses, repeats …" | ✅ |
| Re-add of a removed app whose lang pack is gone; title length before trimming | ML → the two T015 cases | ✅ |

## 5. Manual & Exploratory Checklist

- [ ] Against the API on the test environment (CLT-213): open a language, turn an app off and on, remove, re-add,
      rename, reset, move up/down and drag; one `PUT …/apps/order` per move; Publish afterwards includes the change.
- [ ] Keyboard only: every action; focus stays on the pressed control through the save.
- [ ] Screen reader (VoiceOver or NVDA): "Moved X to position n of m" is announced; a failure is an alert.
- [ ] An off row is greyed (light and dark themes) and its text keeps AA contrast.
- [ ] Drag and drop with a mouse in Chrome, Firefox and Safari; the drop outline clears when the pointer leaves the
      list; the title field takes the caret while a row is being renamed.
- [ ] Responsive at 360, 768 and 1280 px: row controls wrap under the title.

## 6. Results

### Latest `npm run verify`

`CI=true npm run verify` on the host (Node 24.2, no Docker), T008's tree (T009 adds only this file); green before
every task commit.

| Gate | Result | Notes |
| --- | --- | --- |
| lint | ✅ | oxlint, 0 errors |
| typecheck | ✅ | `tsc -b` |
| test | ✅ 4938/4938 tests, 235 suites | 4773 on `main` before this branch |
| build | ✅ | |
| size | ✅ 137.89 kB gzip initial JS (budget 150 kB) | 137.86 kB on `main`; the page is in the lazy languages chunk |

### Coverage (`CI=true npx jest --coverage`, 2026-11-30, T015's tree)

| Scope | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| `LanguagePage.tsx` | 95.83% | 83.33% | 100% | 95.23% |
| `LanguageAppsTab.tsx` | 92.85% | 88.6% | 94.73% | 96.62% |
| `LanguageAppRow.tsx` | 95.89% | 93.22% | 95.83% | 100% |
| `appOrder.ts` | 90.9% | 87.5% | 100% | 100% |
| `appRows.ts` | 94.28% | 88.23% | 100% | 92.59% |
| `problemText.ts` | 73.33% | 86.66% | 100% | 73.33% |
| `http/languageApps.ts` | 96.55% | 89.09% | 100% | 98.8% |
| `mock/languageApps.ts` | 94.11% | 83.33% | 100% | 96.66% |
| All files | 90.78% | 82.94% | 92.4% | 92.79% |

The uncovered lines of `problemText.ts` and `appRows.ts` are the exhaustive `never` defaults of their switches.

### QA pass and code review (2026-11-30)

- **Independent review** (a code-reviewer agent that did not write the code), after T007: PASS WITH FINDINGS, no
  high. Fixed: Reset said "undone" when only the read after it failed, and was not shown at once (T010); the switch's
  visible label was not in its name, WCAG 2.5.3 (T011); focus dropped to the page while a save ran, and failed
  remove/re-add were untested (T012); a deleted language showed a useless "Try again", and a save could land on
  another language's page (T013); a row being renamed was draggable, and the drop outline stuck (T014); the decoder
  failed the list on a changed problem shape, and two mock rules differed from the API (T015).
- **Re-check of T010 to T015** (a verifier agent): PASS, no blockers; its doc-wording note is T016.

## 7. Known Gaps & Risks

- No automated test for the drop outline clearing on leaving the list (T014): it is visible only as styling, which
  tests must not assert (Constitution III); manual check in §5.
- After a Reset, the list is read again once the save has ended; a change made before that read answers could be
  shown and then replaced by the older read. Unlikely (the read is one fast GET); the next change or a reload shows
  the truth.
- Drag and drop is mouse only (the browser's drag events); touch and keyboard users use Move up / Move down.
- A click made while a changed title field is open saves the title first, so that click is ignored (spec edge case).
- Duplicate titles in one language would give rows and buttons the same names.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | Claude (for george) | 2026-11-30 | Ready |
| QA | independent agents | 2026-11-30 | Pass with findings, fixed in T010 to T016; re-check pass |
| Reviewer | | | |
