# Implementation Plan: Create a language version from the library (web)

**Branch**: `055-language-version-from-library-web` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

## Summary

The client gains `appContents.createLanguageVersion` (HTTP and mock), the content page gains a section
"Another language's version" (check, then create the draft and open it), and the draft words stop assuming every
draft is an AI client's. No new route, library or chunk.

## Technical Context

React 19, TypeScript strict, MUI and the shared UI pieces (`Card`, `Button`, `NativeSelect`, `Input`, `Label`,
`Field`, `ErrorText`, `Muted`, `Row`), React Router 7, Jest with Testing Library and jest-axe. The API contract is the
API branch's `docs/openapi.yaml` (read only), copied into the snapshot with `scripts/contract/refresh-schemas.mjs`.

## Constitution Check

- Spec-first, tests first, one commit per task: yes (tasks.md).
- No new dependency: yes.
- Accessibility (Principle VI): labelled controls, a polite live region for the result, focus on the result heading,
  axe in the component spec; the content page is already in the accessibility sweep.
- Start-up bundle: the section lives in the content page's lazy chunk.

## Design

- `src/shared/api/types.ts`: `LanguageVersionInput`, `MissingReference`, `LanguageVersionResult`;
  `ContentVersionSource` adds `generated`. `CmsApi.ts`: `AppContentsApi.createLanguageVersion`.
- `src/shared/api/http/schemaDto.ts`: decoders `missingReference`, `languageVersionResult` (`content` nullable
  `appContent`, which lives in `dto.ts`: the decoder is built there); `http/apps.ts`: the POST.
- `src/shared/api/mock/languageVersion.ts` (new): the API's rules over the mock's library (`assetKey` for keys,
  `collectReferences`, the drafts table of Git Issue 120); `mock/apps.ts` delegates; `seedApps.ts` adds a small
  Haitian Creole library (letters a, m, n, p, t, their phonemes and sounds; no `c`) so a check shows something
  missing, and Hindi with all six letters so a check is ready.
- `src/features/apps/model/languageVersion.ts` (new): the words (the summary line, the groups by type with plural
  labels and counts, an item's line, at most 50 listed).
- `src/features/apps/versions/LanguageVersionPanel.tsx` (new): the section; `ContentFormPage.tsx` composes it and
  navigates to `draftPath` after a create.
- `model/drafts.ts`: `sourceWords('generated')`; `draftLine` without "AI client"; `ContentVersionHistory` and
  `ContentsTable` words for a draft that may be a person's.

## Complexity

None beyond the feature. No dependency table: no library added.
