# Implementation Plan: Reviewer roles and login, web

**Branch**: `61-reviewer-roles-web` | **Spec**: [spec.md](spec.md) | **Issue**: curiouslearning/cl-cms-express-api#61

## Summary

Two roles in the shared types, a `review` namespace in both API clients, one new feature (`src/features/review`), a
second signed-in layout for reviewers, one audience guard in the route map, and the language choice on Users.

## Technical Context

React 19, TypeScript strict, MUI, Jest with Testing Library and `jest-axe`. No new dependency.

## Constitution Check

- I. Strict types: decoders for the new answers; no cast.
- II. Features: `src/features/review` (new, its page exported from `index.ts`), `users`, `auth`; the shell in `src/app`.
- III. Tests first, each rule once at its lowest layer.
- IV. Gates: fast mode per commit.
- V. UI: shared blocks and MUI per component; theme tokens only.
- VI. Accessibility: named players, a named table region, `ContentText` for content, axe checks for both roles.
- VII. The review page and the reviewer's layout are lazy; the start-up bundle gains only the audience guard.
- IX. No dependency.

## Design

- `src/shared/api/types.ts`: `StaffRole`, `ReviewerRole`, `Role`, `REVIEWER_ROLES`, `ROLES`, `isReviewer`; the review types;
  `AllowedUser.reviewLanguages`. `CmsApi.review`. `http/review.ts`, `mock/review.ts`; `mock/runtime.ts` refuses
  reviewers on every access but theirs.
- `src/features/auth/model/permissions.ts`: labels, `canEdit`, and no menu item for reviewers.
- `src/features/auth/components/guards.tsx`: `RequireAudience` (`staff` or `reviewer`), which sends the other on.
- `src/features/review`: `ReviewPage`, `ReviewAssets`, `ReviewGames`.
- `src/app/layout`: `SignedInShell` picks `StaffShell`'s tree or `ReviewerLayout`; `useSignOut` holds the sign-out both use.
- `src/features/users/components`: `LanguageChoice` (checkboxes), `ReviewLanguagesDialog`, `UsersPage`.
- The contract snapshot is refreshed from the API branch (`4d197633`, after its second security review); it also brings #118's audit schemas.

## Rollback

Revert the commits. Nothing is stored in the browser. Reviewers in the API then see the contributor's menu and refusals.
