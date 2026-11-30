# Implementation Plan: Language page with an Apps tab

**Branch**: `claude/clt-214-language-apps-3950c7` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/024-language-apps/spec.md`; API contract
[contracts/language-apps-api.md](contracts/language-apps-api.md) (API spec 035, CLT-213).

## Summary

A new page `/languages/:code`, opened from the languages list, with an Apps tab (default) and a Details tab. The Apps
tab reads `GET /api/languages/:code/apps` and lets editors turn apps off and on, remove and re-add them, edit a title
inline, reset an app, and reorder by Move up / Move down buttons and by the browser's own drag and drop, each reorder
saved by one `PUT …/apps/order`. Every change shows at once and is rolled back with the error when its save fails. A
new `languageApps` namespace in `CmsApi`, with its HTTP client and an in-memory mock that follows the API's rules.

## Technical Context

**Language/Version**: TypeScript (strict, the flags in Constitution I), React 19

**Primary Dependencies**: MUI 9 (`@mui/material`: `Tabs`, `Tab`, `Switch`), react-router 7. **No new dependency**
(research R1).

**Storage**: N/A (the API owns overrides; the mock keeps them in memory)

**Testing**: Jest + jsdom, React Testing Library, `user-event`, `jest-axe`; `fakeFetch` for the HTTP client;
`fireEvent` for the drag events only (user-event has no drag and drop; Constitution III allows it then)

**Target Platform**: evergreen browsers (the CMS web app)

**Project Type**: web front end (single project)

**Performance Goals**: no start-up cost: the page loads with the lazy languages chunk (≤ 150 kB gzip initial JS)

**Constraints**: the order call must name every app that is not removed exactly once; a failed save never leaves a
change on screen (FR-017)

**Scale/Scope**: one page with two tabs, five endpoints, one mock namespace; a language has tens of apps at most

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check |
| --- | --- |
| I. Strict types | `LanguageApp`, `LanguageAppList`, `AppProblem` (open union: known codes + `{ code: string }`) in `types.ts`, decoded in `http/languageApps.ts`; the problem text is an exhaustive `switch` with a fallback for unknown codes. ✅ |
| II. Feature architecture | Page in `src/features/languages/` (components, model, `index.ts`); client in `src/shared/api/{http,mock}`. `model/appOrder.ts`, `model/appRows.ts`, `model/problemText.ts` are pure TS. Other features only through `index.ts`. ✅ |
| III. Colocated behaviour tests | `LanguagePage.spec.tsx`, `LanguageAppsTab.spec.tsx`, model specs, `http/languageApps.spec.ts`, `mock/languageApps.spec.ts`; `it` names follow the scenarios; red first. ✅ |
| IV. Green build | `npm run verify` before each task commit; exit code checked before committing. ✅ |
| V. MUI + theme | `PageHeader`, `SectionCard`, `StatusChip`, `Button`, `Input`, `Muted`, `ErrorText`, MUI `Tabs`/`Switch`; theme colours only (the greyed row uses `text.secondary`/`action.hover`). ✅ |
| VI. Accessibility | Tabs with `tabpanel`s; switches and buttons named with the app's title; Move up / Move down as the keyboard path for reordering, focus kept on the moved app, moves announced in a polite live region; the title field labelled; `/languages/:code` added to `app/a11y.spec.tsx` for each role; axe on each state and the confirm. ✅ |
| VII. Simplicity & performance | Native drag events, no data layer; the page is lazy (the languages chunk). ✅ |
| VIII. Spec-driven | This flow; one commit per task. ✅ |
| IX. Dependencies | None added (research R1). ✅ |

**Target folder**: `src/features/languages/`.

## Project Structure

### Documentation (this feature)

```text
specs/024-language-apps/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/language-apps-api.md   # copied from the API (CLT-213)
├── checklists/requirements.md
├── tasks.md
└── test-plan.md                     # last task
```

### Source Code

```text
src/shared/api/
├── types.ts                  # + LanguageApp, LanguageAppList, AppProblem, AppState, ChosenPack (appended)
├── CmsApi.ts                 # + LanguageAppsApi, CmsApi.languageApps (appended)
├── index.ts                  # + exports
├── http/languageApps.ts      # NEW: the five routes
├── http/createHttpApi.ts     # + languageApps
└── mock/languageApps.ts      # NEW: in-memory list and overrides (+ db.ts field, createMockApi.ts)
src/features/languages/
├── index.ts                  # + LanguagePage
├── model/appOrder.ts         # NEW: move by index, order keys (pure)
├── model/problemText.ts      # NEW: problem code → plain words (pure)
├── model/appRows.ts          # NEW: split listed/removed, state label, pack text, has override (pure)
└── components/
    ├── LanguagePage.tsx      # NEW: header, tabs, Details
    ├── LanguageAppsTab.tsx   # NEW: notices, list, removed section, change queue + rollback
    ├── LanguageAppRow.tsx    # NEW: one row: icon, title (inline edit), packs, state, problems, actions
    └── LanguagesPage.tsx     # language name links to /languages/:code
src/app/routes.tsx            # + languages/:code
src/app/pages/lazyPages.ts(x) # + LanguagePage
src/app/a11y.spec.tsx         # + /languages/:code
```

**Structure Decision**: the existing languages feature and the shared API layer, as in specs 017 to 021. The changes to
`src/shared/api/` shared files (`CmsApi.ts`, `types.ts`, `index.ts`, `createHttpApi.ts`, `createMockApi.ts`, `db.ts`,
`seed.ts`) are additive blocks only, to merge cleanly with CLT-215 (PR #16), which also touches the content client.

## Design notes

- **Client** (`languageApps`): `list(code)`, `setState(code, appKey, state)`, `setTitle(code, appKey, title | null)`,
  `setOrder(code, appKeys)` each answer the decoded `LanguageAppList`; `reset(code, appKey)` answers nothing (204).
  Path segments are encoded (`encodeURIComponent`; an app key holds a `:`).
- **Decoding problems**: known codes are decoded with their fields; an unknown code is kept as `{ code }` (open union),
  so a new API code never breaks the page.
- **Tab state** (`LanguageAppsTab`): `list` (the API's last answer) and `view` (what the screen shows). A change sets
  `view` at once from a pure transform of the current view, queues the call, and on success sets both to the answer;
  on failure sets `view` back to `list` and shows the error in an inline `role="alert"` above the list. One change
  runs at a time: while a save runs, every control is `aria-disabled` and does nothing (amended in T005), so answers
  never overtake each other and a rollback always returns to the last answer (D3).
- **Reorder**: `move(keys, from, to)` returns a new key array; Move up/down use `from ± 1`; drag uses the index of the
  row dropped on. After a button move, focus goes to the same button of the moved app, or to the other one when that
  button is now unavailable (first/last). Each move is announced: "Moved <title> to position n of m".
- **Inline title**: an "Edit title" button swaps the title for a labelled field (max 200); Enter or blur saves (sends
  `null` when empty), Escape cancels, focus returns to the "Edit title" button.
- **Mock**: `db.languageAppOverrides` rows `{ langCode, appKey, state, title, sortOrder }`. The list is built from the
  `lang` items of the language (newest version per engine and book), the engine and core packs, the engine records and
  the overrides, with the API's problems (missing runtime, missing book pack, missing icon) and list order (saved
  order, then title, then key). Writes follow the API: 404 for an unknown language or app (a removed app can be set
  `on`), 400 for an order that misses, repeats or names an unknown or removed key, a row deleted when it equals the
  default. Seed: overrides empty; the seed's existing lang items give the apps.

## Complexity Tracking

No violations.
