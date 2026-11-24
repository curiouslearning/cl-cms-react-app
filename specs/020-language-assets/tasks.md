---

description: "Tasks for spec 020, the Language assets page (React)"
---

# Tasks: Language assets page (React)

**Jira**: [CLT-130](https://curiouslearning.atlassian.net/browse/CLT-130)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/language-asset-sets-contract.md](contracts/language-asset-sets-contract.md), [quickstart.md](quickstart.md)

**Prerequisites**: branch `clt-130` from `main` (`f64206b`); the API's spec 033 on its `clt-130` branch.

**How this feature was built**: CLT-130 was built first, in pieces with the product owner, then reviewed by an
independent reviewer; this spec was written from that code. The implementation is recorded as delivered (T002), not
redone task by task.

**Tests**: MANDATORY. T002 lists the specs the delivered code has.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story (US1, US2)

## Commits

- One task = one commit: the task's code, its tests, and its `[X]` in this file. `npm run verify` passes at every
  commit.
- Subject: `<type>(020-language-assets): <TaskID> <imperative summary>`; body line:
  `Spec: specs/020-language-assets/tasks.md#<TaskID>`; trailer `Refs: CLT-130`.
- T002, the delivered implementation, is one commit (plan.md, Complexity Tracking).

---

## Phase 1: Spec

- [X] T001 Spec artifacts: `specs/020-language-assets/` (spec, plan, research, data model, quickstart, contract,
  tasks, checklist), one `docs(020-language-assets)` commit.

---

## Phase 2: The delivered implementation (US1, US2)

- [X] T002 The Language assets page, as built for CLT-130 (FR-001 to FR-012; US1, US2), one commit.
  - **Page**: `src/features/requirements/components/LanguageAssetsPage.tsx`; `model/requirements.ts`
    (`LANGUAGE_ASSETS_PATH`); `index.ts`; the "Language assets" link in `RequirementsPage.tsx`.
  - **Route**: `src/app/routes.tsx`, `src/app/pages/lazyPages.ts`.
  - **Client**: `src/shared/api/types.ts` (`LanguageAssets` and its parts), `CmsApi.ts`
    (`RequirementsApi.languageAssets`), `http/requirements.ts` (the decoder and the call), `mock/requirements.ts`.
  - **Specs**: `LanguageAssetsPage.spec.tsx` (13, axe included), `http/requirements.spec.ts` (3), the member count in
    `http/createHttpApi.spec.ts`, the route in `src/app/a11y.spec.tsx` (for each role).
  - **Delivery artifacts**: `CHANGELOG.md` (Unreleased, Added), [test-plan.md](test-plan.md).
  - **Gates at the commit** (2026-11-23): see the commit message.

---

## Phase 3: Before merge

- [X] T003 QA verification: an independent QA agent checks every acceptance scenario of spec.md against the code and
  the specs, and re-runs `npm run verify`. Findings become new tasks (T005 onwards), one commit each.
  - **Done** 2026-11-23 (report: `Ticket MDs/To Do/CLT-130/qa-react.md`): PASS WITH ISSUES, no blocker or major;
    the contract matches the API field by field. Its findings are T005 to T007. `npm run verify` after them, at
    `6009616` (2026-11-24): see test-plan.md §6.
- [X] T004 [P] Security review (the `curiouslearning/claude` template's workflow, step 9): `/security-review` on the
  branch diff. HIGH findings become new tasks.
  - **Done** 2026-11-23, by hand (report: `Ticket MDs/To Do/CLT-130/security-review.md`). `/security-review` must
    run inside the checkout, which the session couldn't reach, so a security-engineer reviewer applied its method to
    `f64206b..b3a1481` (the T002 tree) with the API's diff, then every category of the security guidance. PASS:
    nothing HIGH, MEDIUM or LOW with a concrete exploit; library text is rendered as text (`ContentText`), no raw
    HTML sink, no link built from data. T005 to T007 came after it and change a label, a message and specs only.

The code review (the template's step 8) was done before this spec by an independent reviewer at maximum effort
(2026-11-23); its React findings (#12, #13, #15, and #8, #11) are fixed in T002.

---

## Phase 4: Findings from T003 and T004

The QA pass (T003, 2026-11-23) found these; one commit each. The security pass (T004) found nothing to fix.

- [X] T005 [US1] Name the page's picker "Language to check", apart from the header's "Language" picker (spec 008's
  rule; two "Language" dropdowns read the same to a screen reader). FR-002; a check in `src/app/a11y.spec.tsx`.
- [X] T006 [US1] For a book app with no list, say that neither the game nor the book has one (CLT-129's wording).
- [X] T007 Strengthen the weak specs (the header's language, the URL and the back link after picking, the plural
  unknown-sizes line, the mock's 404 and `published: false`), drop the unchecked cast, and correct the test plan's
  claims.

---

## Dependencies & Execution Order

- T001 → T002 → T003 and T004 (independent) → findings as new tasks.
- The API (spec 033) merges first: the page calls its route. If `main` takes spec number 020, this folder moves.
