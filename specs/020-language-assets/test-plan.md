# Test Plan: Language assets page

**Feature**: `specs/020-language-assets/` | **Branch**: `clt-130` | **Date**: 2026-11-23
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off

> Generated when the delivered implementation (T002) was complete; updated after T003 (QA) and T004 (security
> review), whose findings are T005 to T007.

## 1. Scope

### In scope

- US1: the Language assets page (published note, download size, each app's check, the assets table, the language
  picker, errors and empty states, accessibility).
- US2: the links between Asset requirements and Language assets keep the language.
- The client call over HTTP and in the mock.

### Out of scope

- How the API works the set out (spec 033 in `cl-cms-express-api`, with its own scenarios).
- The language Apps tab and the Publish preview (CLT-214, CLT-220): not built.

## 2. Test Approach

| Level | Tooling | Location |
| --- | --- | --- |
| Behavior (components) | Jest + React Testing Library + user-event + jest-axe | `src/features/requirements/components/LanguageAssetsPage.spec.tsx` |
| Client | Jest with a fake `fetch` | `src/shared/api/http/requirements.spec.ts`, `createHttpApi.spec.ts` |
| App-wide accessibility | Jest + jest-axe through the real shell | `src/app/a11y.spec.tsx` |
| Static analysis | `tsc -b` (strict), oxlint | `npm run typecheck`, `npm run lint` |
| Build | Vite production build, size budget | `npm run build`, `npm run size` |
| Manual / exploratory | Browser against the local API (quickstart.md) | n/a |

**Environments**: Node 22 in `node:22-bookworm-slim`, jsdom (automated); the built-in browser of the Claude desktop app
against the local API on 5713 (manual).

## 3. Traceability Matrix

| Story | Acceptance criterion | Spec file → test name | Target file | Status |
| --- | --- | --- | --- | --- |
| US1 | 1. The estimate: count, bytes, unknown sizes, what it leaves out | `LanguageAssetsPage.spec.tsx` → "shows the language's download estimate, and says what it leaves out" | `LanguageAssetsPage.tsx` | ✅ Pass |
| US1 | 2. Publish ships the language, or doesn't | → "says Publish ships the language when it does (CLT-130 review #8)"; "says Publish doesn't ship a language that isn't Active or has no published app (CLT-130 review #8)" | `LanguageAssetsPage.tsx` | ✅ Pass |
| US1 | 3. An app's card: status, id, rules table, the named toggle, the failing item | → "shows each published app's check, with the failing items behind a toggle" | `LanguageAssetsPage.tsx` | ✅ Pass |
| US1 | 4. Failing item text in the language's own direction | → "shows a failing item's text in the language's own direction (CLT-130 review #12)" | `LanguageAssetsPage.tsx` | ✅ Pass |
| US1 | 5. A check that couldn't run; no list for a game app, and for a book app | → "says when an app's check couldn't run, and when neither a book app's game nor its book has a list"; "says when a game app's game has no list (CLT-130 QA)" | `LanguageAssetsPage.tsx` | ✅ Pass |
| US1 | 6. The assets table: key, type, size, "unknown" | → "lists every asset by key, with its type and size" | `LanguageAssetsPage.tsx` | ✅ Pass |
| US1 | 7. The header's language, and picking another | → "starts with the header's language when the link names none" (the header on Hindi, not the default); "asks for another language when one is picked, and keeps it in the URL and on the link back" | `LanguageAssetsPage.tsx` | ✅ Pass |
| US1 | 7. The page's picker is named apart from the header's "Language" (FR-002, spec 008) | `a11y.spec.tsx` → "names the Language assets page’s picker apart from the header’s (CLT-130 QA, spec 008)" | `LanguageAssetsPage.tsx` | ✅ Pass |
| US1 | 8. An unknown language shows the API's error | → "shows the API's error for an unknown language" | `LanguageAssetsPage.tsx` | ✅ Pass |
| US1 | 9. A language that publishes no app (the mock) | → "says so when the language publishes no app (the mock API has none)" (with "Publish doesn't ship"); `mock/requirements.spec.ts` → both cases | `LanguageAssetsPage.tsx`, `mock/requirements.ts` | ✅ Pass |
| US1 | 10. No axe violations, with the items open too | → "has no accessibility violations, with the failing items open too"; `a11y.spec.tsx` → "/inventory/requirements/language-assets" (each role) | `LanguageAssetsPage.tsx` | ✅ Pass |
| US2 | 1. The link back keeps `?language=` | → "keeps the picked language on the link back to the asset requirements (CLT-130 review #15)"; "asks for another language when one is picked, and keeps it in the URL and on the link back" | `LanguageAssetsPage.tsx` | ✅ Pass |
| US2 | 1. The Asset requirements page's link keeps its language | Manual (§5): CLT-129's page has no spec yet (its open task T004) | `RequirementsPage.tsx` | ⏳ Manual |
| FR-011 | The client calls the route and decodes the answer strictly | `http/requirements.spec.ts` → "reads a language's asset set, estimate and app checks from GET /api/languages/{code}/assets"; "encodes the language code in the path"; "refuses an answer with an unknown app status"; `mock/requirements.spec.ts` → "answers an empty set that Publish does not ship, for a known language", "is 404 for an unknown language, as the API is"; `createHttpApi.spec.ts` → "covers all 135 CmsApi members …" | `http/requirements.ts` | ✅ Pass |

## 4. Edge Cases & Negative Tests

| Case | Covered by | Status |
| --- | --- | --- |
| A size of `null` shows "unknown" | "lists every asset by key, with its type and size" | ✅ |
| Several unknown sizes ("1 asset has" vs "N assets have") | "shows the language's download estimate, and says what it leaves out" (singular); "counts several unknown sizes in the plural (CLT-130 QA)" | ✅ |
| A link's language that isn't one to pick is still offered (spec edge case) | "still offers a link's language that isn't one to pick (CLT-130 QA)" | ✅ |
| An unknown app status from the API is refused | "refuses an answer with an unknown app status" | ✅ |
| A language code with a space is encoded | "encodes the language code in the path" | ✅ |
| No language at all (empty picker) | Not automated: the page says "Pick a language." | ⏳ |

## 5. Manual & Exploratory Checklist

- [x] With the local API and FTM English: published note, 89 assets, about 526.5 KB, FTM blocking with `q` and the test
  letter, no console errors (2026-11-23)
- [x] Spanish: "Publish doesn't ship this language now" (2026-11-23)
- [x] The toggle's accessible name: "Show 2 failing items: Letters with their sounds" (2026-11-23)
- [ ] The Asset requirements page's "Language assets" link keeps `?language=`
- [ ] Keyboard-only: the picker, both links and each toggle
- [ ] A screen reader (NVDA) reads the cards' headings and the toggles
- [ ] Responsive layout at 360px, 768px and 1280px
- [ ] A right-to-left language with failing items

## 6. Results

### Latest `npm run verify` (2026-11-24, `web-checks.sh`, at `6009616`, after T005 to T007)

| Gate | Result | Notes |
| --- | --- | --- |
| lint | ✅ | oxlint, 0 warnings |
| typecheck | ✅ | |
| test | ✅ 4,667 of 4,668 | The one failure, `a11y.spec.tsx` › "the language library … the delete confirmation and the referenced-letter notice", is the known timeout under load (not this feature); it passes alone |
| build | ✅ | |
| size | ✅ 137.87 kB initial JS (budget 150 kB) | 137.66 kB on `main`; no chunk cycles, lazy chunks only loaded lazily |

### Coverage (`jest --coverage`, the page and its client, 2026-11-23)

| Scope | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| `src/features/requirements/components/LanguageAssetsPage.tsx` | 97.22% | 80.95% | 100% | 96.77% |

`http/requirements.ts` and `mock/requirements.ts` also hold CLT-129's code, whose specs are CLT-129's open task T007;
their CLT-130 parts are covered by the client specs above.

## 7. Known Gaps & Risks

- The Asset requirements page's new link has no spec (CLT-129's pages have none yet).
- The mock's set is always empty, so real data is tried against the API.
- QA (T003): PASS WITH ISSUES, fixed in T005 to T007. The security review (T004): PASS.

## 8. Sign-off

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Developer | | | |
