# Implementation Plan: Tokens can't change app-facing content without a person, web (Git Issue #83)

**Branch**: `083-tokens-and-publish-rest-web` | **Spec**: [spec.md](spec.md)

## Summary

Follow the API branch `083-tokens-and-publish-rest`: decode `mediaDrafts`, add the accept and discard calls, keep
media drafts in the mock (with one seeded), show them in the library's asset panel with Accept and Discard for
editors, and limit uploads to editors in the navigation, the route and the mock. No new library.

## Technical Context

React 19, MUI, TypeScript strict, Jest + RTL + jest-axe; the API contract snapshot from `docs/openapi.yaml` of the API
branch (`scripts/contract/refresh-schemas.mjs --api`).

## Design

- `src/shared/api/types.ts`: `MediaDraft`, `MediaDraftStatus`; `mediaDrafts` on `LibraryAssetDetail`.
- `src/shared/api/http/libraryDto.ts`: the decoder (the `fileUrl` made absolute like audio); `http/library.ts`: the two calls.
- `src/shared/api/mock/library.ts` + `db.ts` + `seed.ts`: `mediaDrafts` records holding the file, accept and discard,
  the seed's pending draft; `catalog.ts`: uploads `editor`.
- `src/features/library/components/AssetMediaDrafts.tsx`: the section; `model/mediaDrafts.ts`: the words.
- `src/features/upload/components/UploadPage.tsx`: the upload cards for editors, a note for contributors;
  `UploadCards.tsx` and `model/uploadRules.ts` lose the contributor-only engine lock.

## Constitution Check

Tests first per task; accessibility with jest-axe; no new dependency; specs updated (UISPEC, DEVSPEC, TESTSPEC, PRD
fragments), CHANGELOG and test plan.
