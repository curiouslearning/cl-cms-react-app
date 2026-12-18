# Test Plan: Home, what needs attention

**Feature**: `specs/111-home-page/` | **Branch**: `111-home-page` | **Date**: 2026-12-16
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when all tasks in `tasks.md` are complete (Constitution: Delivery Artifacts → `test-plan.md`).

## 1. Scope

### In scope

- US1: "Needs attention": the waiting publish, apps that can't be published, short or failed library checks, UI text
  gaps, each with a link to the page that fixes it.
- US2: the four counts with their notes and links.
- US3: the Publish card: the live revision, a running publish, the next publish or why its preview is unavailable.
- US4: the language readiness table, with words where there is no number.
- US5: Home at `/` and first in the menu for every role; the landing after sign-in.
- The client (`CmsApi.home.summary()`) and the mock's summary.

### Out of scope

- The API (`GET /api/home/summary`, merged in the API's PR #126): its own tests are in the API repo.
- The "manifest failing its cross-check" row (#116), review assignments and AI flags (the issue).

## 2. Test Approach

| Level                      | Tooling                                         | Location                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| Behavior (components)      | Jest + React Testing Library + user-event + jest-axe | `src/features/home/components/HomePage.spec.tsx` |
| Domain logic               | Jest (pure `model/` functions)                  | `src/features/home/model/homeWords.spec.ts`      |
| Client and mock            | Jest with `fakeFetch`; the mock API             | `src/shared/api/http/home.spec.ts`, `src/shared/api/mock/home.spec.ts` |
| Contract                   | The fixture checked against the API's `HomeSummary` schema | `src/test/contractFixtures.spec.ts` |
| Shell, menu, landing, a11y | Jest over the whole app                         | `SideNav.spec.tsx`, `breadcrumbs.spec.ts`, `App.spec.tsx`, `signInLanding.spec.tsx`, `a11y.spec.tsx` |
| Static analysis            | `tsc -b` (strict), oxlint                       | `npm run typecheck`, `npm run lint`              |
| Build                      | Vite production build, size budget             | `npm run build`, `npm run size`                  |
| Manual / exploratory       | The mock in a browser (see §5)                  | Vite dev server on port 5741                     |

**Environments**: Node 22 on the host (macOS), jsdom (automated); Chromium in the Claude Code browser pane (manual).

## 3. Traceability Matrix

| Story | Acceptance criterion (Given/When/Then)         | Spec file → test name                           | Target file                | Status |
| ----- | ---------------------------------------------- | ----------------------------------------------- | -------------------------- | ------ |
| US1 | A waiting publish is listed with its changes and a link to Publish | `homeWords.spec.ts` → "lists the publish item, then each app, …"; `HomePage.spec.tsx` → "lists each item with its tag, title, words and a link of its own …" | `model/homeWords.ts`, `AttentionList.tsx` | ✅ Pass |
| US1 | An app that can't be published names language, app, problems; links to its language | same, and `problemWords` "words %j" (every code) | `homeWords.ts` | ✅ Pass |
| US1 | A short or failed check names app and language, with the reason; links to Language assets | same | `homeWords.ts` | ✅ Pass |
| US1 | UI text gaps say how many of each; link to the audit | same; "words UI text gaps with only what is there, …" | `homeWords.ts` | ✅ Pass |
| US1 | Nothing needs attention → said in words | "says so when nothing needs attention"; "says nothing needs attention with an empty list" | `AttentionList.tsx` | ✅ Pass |
| US2 | Four counts with a line each, linked to Languages, Library, the audit, Publish | `HomePage.spec.tsx` → "shows each count with its note, linked …"; `countCards` "gives the four counts …" | `HomeCounts.tsx` | ✅ Pass |
| US2 | A library that couldn't be read is named in the missing-audio note | "says which languages the missing-audio count leaves out, …" | `homeWords.ts` | ✅ Pass |
| US3 | Live revision: number, when, by whom, languages and apps, rollback target | "shows the live revision, the next publish and a link to the preview"; `publishWords` "describes the live revision, …" | `PublishCard.tsx` | ✅ Pass |
| US3 | Nothing ever published → nothing is live | "says nothing is live, a publish is running, and the preview is unavailable, …" | `PublishCard.tsx` | ✅ Pass |
| US3 | A running publish: who and when | same; "says nothing is live before the first publish, and words a running publish" | `homeWords.ts` | ✅ Pass |
| US3 | What a publish now would do, or nothing to publish | "says when there is nothing to publish" | `homeWords.ts` | ✅ Pass |
| US3 | Preview unavailable → the reason, rest of the page shown | "says the preview is not available, with the reason"; the page test above | `homeWords.ts`, `PublishCard.tsx` | ✅ Pass |
| US4 | One row per language with name link, code, status, items, audio %, UI text %, apps, checks | "shows one row per language, with its link, status and cells in words"; `readinessRows` "gives each language its cells, …" | `ReadinessTable.tsx` | ✅ Pass |
| US4 | Library couldn't be read → said in words | same | `homeWords.ts` | ✅ Pass |
| US4 | Checks couldn't run → said | same; `checksCell` rows | `homeWords.ts` | ✅ Pass |
| US4 | English or a language left out of the audit → why no percentage | "says when there are no items, no strings, or the audit leaves a language out" | `homeWords.ts` | ✅ Pass |
| US4 | No items or no strings → said instead of a percentage | same; percentages rounded down: "rounds percentages down, …" | `homeWords.ts` | ✅ Pass |
| US5 | `/` shows Home with "Home" current in the menu and the breadcrumb | `App.spec.tsx` → "opens Home at the root address, without a redirect"; `SideNav.spec.tsx` → "puts Home first for a %s, …", "marks Home current only at the root address"; `breadcrumbs.spec.ts` → "/ shows [\"Home\"]" | `routes.tsx`, `permissions.ts`, `SideNav.tsx`, `breadcrumbs.ts` | ✅ Pass |
| US5 | Sign-in with no page to return to lands on Home | `signInLanding.spec.tsx` (the default-page cases); `App.spec.tsx` → "signs in with the keyboard" | `routes.tsx` | ✅ Pass |
| FR-002 | Loading, and failure with "Try again" that loads again | "shows the loading state while the summary loads"; "shows the reason with \"Try again\" …" | `HomePage.tsx` | ✅ Pass |
| FR-007 | No languages → said instead of empty parts | "says there are no languages yet, …" | `HomePage.tsx` | ✅ Pass |
| FR-008 | No data-changing control; header links for every role | "shows its heading, what it is for, and links …" | `HomePage.tsx` | ✅ Pass |
| FR-009 | The client reads the summary and checks its shape; an unknown problem code kept | `http/home.spec.ts` (5) | `http/home.ts` | ✅ Pass |
| FR-010 | The mock answers by the API's rules | mock `home.spec.ts` (8) | `mock/home.ts` | ✅ Pass |
| FR-011 | Lazy section; theme tokens only; zero axe violations for every role | `a11y.spec.tsx` (`/`, three roles); "has no accessibility violations in the %s scheme"; `styling.spec.ts`; `npm run size` | `lazyPages.ts`, `prefetchManifest.ts` | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case                                   | Covered by                         | Status |
| -------------------------------------- | ---------------------------------- | ------ |
| Every language retired | "says no language is in setup or active when every language is retired" | ✅ |
| A live revision without its time or summary | `publishWords` "says what the live revision does not record, in words" | ✅ |
| An unknown app problem code | `http/home.spec.ts` "keeps an app problem code it does not know, …"; `problemWords` (`other`) | ✅ |
| A language in an item that the rows don't list | `attentionItems` (`sw` shown by its code) | ✅ |
| A malformed answer | `http/home.spec.ts` "rejects a malformed answer" | ✅ |
| The session ended | mock `home.spec.ts` "needs a session" | ✅ |
| A long language code | "keeps a language code on one line, however long" | ✅ |
| Two problems that read the same | keyed by place in `AttentionList.tsx` (no duplicate-key warning) | ✅ (by construction) |
| Two apps of one language with the same title | "adds the app id to the link names of two apps with the same title in one language" (T020) | ✅ |
| A publish running while changes wait | "leaves out the waiting publish while a publish is running, …" (T019) | ✅ |
| 29, 57 or 58 of 100 (floating point) | "rounds percentages down, …" (T016) | ✅ |
| A count link read by a screen reader | the count links' accessible descriptions in `HomePage.spec.tsx` (T022) | ✅ |
| A readiness row read across | the row header in `HomePage.spec.tsx`; `table.spec.tsx` "makes a cell the row header when asked, …" (T021) | ✅ |
| The empty path | `breadcrumbs.spec.ts` "Not found" `''` (T025) | ✅ |

## 5. Manual & Exploratory Checklist

Done on 2026-12-16 against the mock (`VITE_API_MODE=mock`, Vite on port 5741, Chromium in the browser pane), signed in
as contributor; the server was stopped afterwards.

- [x] Sign-in lands on `/`; "Home" is the current menu item and the breadcrumb is "Home".
- [x] Dark and Light schemes: counts, "Needs attention", the Publish card and the readiness table read clearly (by eye).
- [x] Keyboard: a "Fix on the language's page" link shows the focus ring (2px solid) and Enter opens `/languages/hi`.
- [x] Found and fixed: a long code (`haitian-creole`) broke one letter per line (T015).
- [ ] Not checked: a screen reader; widths of 360px and 768px; Firefox, Safari, Edge; the failure state in the
  browser (the dev hook `failNext` was taken by another request first; the jsdom test covers it).
- [ ] Not checked in the browser after the review fixes (T016 to T025); their jsdom tests cover them.
- [ ] Not checked against the real API (no API was run; the live server is not to be touched).

## 6. Results

### Latest `npm run verify`

`CI=true npm run verify` at `c7a3e40` (T025, the last code commit of the review fixes of PR #38), on macOS, Node 22:

| Gate        | Result | Notes |
| ----------- | ------ | ----- |
| lint        | ✅      | oxlint, no findings |
| typecheck   | ✅      | `tsc -b` |
| test        | ✅ 5660/5660 tests, 250/250 suites | two workers; 5 more than at `86f0926` (5655) |
| build       | ✅ initial JS 138.39 kB gzip | budget 150 kB; sound chunk graph |

### Coverage (`npm run test:coverage`)

| Scope                         | Statements | Branches | Functions | Lines |
| ----------------------------- | ---------- | -------- | --------- | ----- |
| All files                     | 94.36%     | 87.26%   | 96.8%     | 96.14% |
| `src/features/home/components/` | 100%     | 95.83%   | 100%      | 100%  |
| `src/features/home/model/`    | 97.33%     | 95.78%   | 100%      | 97.01% |
| `src/shared/api/http/home.ts` | 100%       | 100%     | 100%      | 100%  |
| `src/shared/api/mock/home.ts` | 91.07%     | 81.25%   | 100%      | 89.79% |

`src/features/home/index.ts` shows 0%: it is the lazy entry, re-exporting the page, which the specs import directly.

## 7. Known Gaps & Risks

- Contrast of the page in jsdom is not measured; the page uses only theme tokens whose pairs `theme.spec.tsx` checks,
  and the readiness bars are decorative. Checked by eye in both schemes.
- The page has not been run against the real API; the client is checked against the contract's `HomeSummary` schema.
- The mock never fails a part, so failed parts are tested with staged summaries, not with the mock.

## 8. Sign-off

| Role      | Name | Date | Decision |
| --------- | ---- | ---- | -------- |
| Developer | Claude (agent) | 2026-12-16 | Ready |
| Reviewer  |      |      |          |
