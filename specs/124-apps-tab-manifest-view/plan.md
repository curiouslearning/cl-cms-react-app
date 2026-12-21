# Implementation Plan: The Apps tab is a view of the language manifest

**Branch**: `124-apps-tab-manifest-view-web` | **Spec**: [spec.md](spec.md)

## Summary

Decode the list's `manifest`, show it (and the QA lock) on the Apps tab, fix the optimistic rules for a re-added or
reset app, and make the mock's Apps tab a view of the mock's language manifest that writes it.

## Technical Context

React 19, TypeScript strict, MUI, Vitest with Testing Library. No new dependency. No new route.

## Constitution Check

- Spec-driven: living documents updated in the last tasks, one commit each, with fragments.
- Tests first: each task's `it(...)` cases fail before the task.
- Accessibility (R-46): the state is a word; the QA note is a `role="note"`; links are real links.
- The mock answers as the API does (US5), checked in `mock/languageApps.spec.ts`.

## Design

- `src/shared/api/types.ts`: `LanguageAppList.manifest`.
- `src/shared/api/http/languageApps.ts`: `manifest` decoded with `withDefault(nullable(object(...)), null)`.
- `src/shared/api/mock/languageApps.ts`: `buildLanguageApps(db, code, now)` reads the language manifest (made first
  by `ensureLanguageManifests`); the writes change the manifest record (`changed`: version + 1, `updatedBy`,
  `updatedAt`). The automatic list from override rows (the change-over's source) moves into `mock/gameManifests.ts`
  as `automaticLanguageApps`, so the two mock files do not import each other.
- `src/features/languages/model/appRows.ts`: `canReset` (replaces `hasOverride`), `withState` and `withReset`.
- `src/features/languages/components/LanguageAppsTab.tsx`: the manifest line, the QA note and read-only list; copy.

## Project Structure

No new files outside this folder.
