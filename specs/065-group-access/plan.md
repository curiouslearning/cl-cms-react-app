# Implementation Plan: Groups screen (web)

**Branch**: `65-group-access-slice1` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md) | **Issue**: curiouslearning/cl-cms-express-api#65

## Summary

One page on `/api/groups` with two panels, the list and the chosen group, built from the pieces the Manifests page uses.
The refused delete on the Manifests page names the groups, and the audit log knows the record kind `group`.

## Technical Context

React 19, TypeScript strict, MUI, React Router, Jest with Testing Library and `jest-axe`. No new dependency. Contract: the
API repository's `specs/065-group-access/contracts/rest-api.md` and its `docs/openapi.yaml`.

## Constitution Check

- I. Strict types: the client decodes every field; an unknown status, purpose or state is refused like today.
- II. Features: a new feature `src/features/groups` with its `index.ts`. The words for a manifest's purpose and state are
  the manifests feature's, exported from its `index.ts` as types and functions only (R2 in research.md).
- III. Tests first, each rule once at its lowest layer: codes and counts in `model/*.spec.ts`, requests in
  `http/groups.spec.ts`, the mock's rules in `mock/groups.spec.ts`, the page's behaviour in `GroupsPage.spec.tsx`.
- IV. Gates: fast mode per commit, `npm run verify` once at the end.
- V. UI: MUI and theme tokens only, the shared building blocks; one new menu icon.
- VI. Accessibility: the page joins the axe sweep and the label check; focus returns after a confirmation or a group's
  close; states are words in chips, never colour alone.
- VII. The page is its own lazy chunk, prefetched like the other menu pages; the startup budget is unchanged.
- VIII. Spec Kit straight through; the living documents last.
- IX. No dependency.

No violation, before or after the design.

## Design

- `src/shared/api`: `Group`, `GroupManifest`, `GroupInput`, `GroupChange` (`types.ts`), `GroupsApi` (`CmsApi.ts`),
  `http/groups.ts`, `mock/groups.ts` with sample groups; `gameManifests.remove` of the mock refuses a listed manifest.
- `src/features/groups/model/groupCode.ts`: the code's rule and its message. `model/groupWords.ts`: "2 languages",
  the confirmations' texts.
- `src/features/groups/components`: `GroupsPage.tsx` (header, notice, both panels), `GroupList.tsx` (search, rows),
  `GroupPage.tsx` (one group and its changes), `GroupDialogs.tsx` (new, edit, give).
- Shell: `NAV_ITEMS` (Release, after Manifests), the route, `lazyPages`, `sectionLoaders`, `PREFETCH_TARGETS`, the icon.
- One write at a time; every write sends the version shown; `GROUP_CHANGED`, `GROUP_CLOSED` and a 404 load the group
  again and say why.

## Project Structure

```text
src/features/groups/{index.ts,components/,model/}
src/shared/api/{types.ts,CmsApi.ts,sessionGuard.ts,http/groups.ts,mock/groups.ts}
src/app/{routes.tsx,pages/,layout/SideNav.tsx}
src/features/{auth,manifests,audit-log}/          (the menu, the refused delete, the kind of record)
specs/065-group-access/
```
