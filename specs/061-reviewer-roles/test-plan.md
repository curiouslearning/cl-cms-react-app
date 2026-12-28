# Test Plan: Reviewer roles and login, web

**Feature**: `specs/061-reviewer-roles/` | **Branch**: `61-reviewer-roles-web` | **Date**: 2026-12-28
**Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)
**Status**: Ready for sign-off (automated part)

## 1. Scope

In: the client's roles and review reads, the review page, what reviewers and staff can reach, letting a reviewer in on
Users. Out: assignments, checklists and verdicts (#62); what the API refuses, which its own tests prove.

## 2. Test approach

Jest with React Testing Library and `jest-axe`, on the mock and on the HTTP client with a fake server; each rule at its
lowest layer (TESTSPEC 2.2).

## 3. Traceability

| Story | Criterion | Spec file |
|---|---|---|
| US1.1, US1.4 | Roles kept, an unknown one is contributor; no languages from an older API | `permissions.spec.ts`, `http/dto.spec.ts` |
| US1.2, US1.3 | The mock's refusals; only the languages given | `mock/review.spec.ts`, `mock/curation.spec.ts` |
| US2.1 to US2.5 | The page for each role, no language, a failed read, no changing control | `ReviewPage.spec.tsx` |
| US3.1 to US3.3 | A reviewer's start and every other address; staff at `/review`; requests sent | `src/app/reviewer.spec.tsx` |
| US4.1 to US4.3 | Adding, changing languages, reactivating | `UsersPage.reviewers.spec.tsx` |
| US4.4 | The setting off: levels hidden, the refusal shown, the session's permission read | `UsersPage.reviewers.spec.tsx`, `mock/curation.spec.ts`, `http/dto.spec.ts`, `sessionInfo.spec.ts` |
| US4.7 | A change made on a row, or in a languages dialog, that is out of date; the list loaded again | `UsersPage.reviewers.spec.tsx`, `mock/curation.spec.ts`, `http/users.spec.ts` |
| US4.5, US4.6 | The confirmation both ways; a deleted language left out | `UsersPage.reviewers.spec.tsx` |

## 4. Edge cases

An empty kind and no published game; a list that became shorter; a letter with one label twice; the first and last page's buttons; languages ticked, then the level changed back to staff;
a change that fails keeps its dialog; a reviewer nobody added.

## 5. Manual checklist (not run)

- [ ] In a browser on the mock: add a reviewer with languages, sign out, sign in as that role, play a recording
- [ ] Keyboard only and a screen reader on `/review` and the languages dialog
- [ ] 360px, 768px and 1280px, light and dark
- [ ] Against the real API, once both parts are on `develop`

## 6. Results

Fast mode at each commit (its message has the counts). The full `npm run verify` runs once after the review
fixes, before the pull request; its counts are in the pull request.

## 7. Known gaps and risks

- Nothing here was seen in a browser.
- The web needs the API's part released first, and the API's `REVIEWERS_ENABLED` on before a level shows; an older web shows a reviewer the contributor's menu, whose pages the API
  refuses.
- A reviewer sees every asset or published game of their languages until #62 assigns them.
