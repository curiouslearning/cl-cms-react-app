# Implementation Plan: Review status of library items and recordings (web)

**Branch**: `40-asset-review-status` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

## Summary

The library's list, panel and recordings show the API's review states (`specs/174-asset-review-status` there), and editors
set them. One new component does the history and the form for an item and for a recording.

## Technical Context

React 19, MUI, TypeScript strict, Jest with React Testing Library; no new library. The contract is the API branch's
`docs/openapi.yaml`: `review` on `LibraryAssetSummary` and `AudioVersion`, `GET`/`POST /api/library/assets/{id}/reviews`,
`POST /api/library/audio-versions/{versionId}/reviews`, and the list's `review` parameter.

## Constitution Check

Feature-driven (library, shared API), tests first, accessible (axe on the open form), no new dependency, start-up bundle
unchanged (the library is a lazy route). No violation, so no complexity table.

## Design

- **Client** (`src/shared/api`): `REVIEW_STATES`, `ReviewState`, `CurrentReview`, `AssetReviewState`, `AssetReview`,
  `ReviewInput`; `LibraryApi.reviews(assetId)`, `addReview(assetId, input)`, `addRecordingReview(versionId, input)`;
  `LibraryQuery.review`. The API's `review` of an item can be null for a UI text only, which this client never lists; a
  missing or null one (an older API) reads as Not reviewed.
- **Mock** (`mock/reviews.ts`): `db.reviews`, rows only added; the rules of the API for a signed-in person. `changedSince`
  compares the content text the mock's snapshots fingerprint, without the audio. The seed has a few states to look at.
- **Words** (`features/library/model/reviews.ts`): each state's label and chip tone, once.
- **List**: a "Review" column (`AssetTable`) and a "Review" select (`AssetFilterBar`), `review` in `libraryParams`.
- **Panel**: `AssetReviews.tsx` has the "Review status" section (`AssetReviewStatus`) and `ReviewHistory`, the button with
  the history and the form, which `AssetRecordings` uses under each recording. After a save the entries are read again and
  the page's `onChanged` reloads the panel and the row; the form stays, emptied, so focus stays on its button.

## Project Structure

`src/shared/api/{types,CmsApi}.ts`, `http/{library,libraryDto}.ts`, `mock/{reviews,library,audioVersions,db,seed}.ts`;
`src/features/library/model/{reviews,libraryParams}.ts`;
`src/features/library/components/{AssetReviews,AssetRecordings,AssetDetail,AssetTable,AssetFilterBar,LibraryPage}.tsx`;
`src/test/contract/openapi-schemas.json`.

Research, data model, contracts and quickstart have no file of their own: there was nothing to research, and the API's
contract is the data model.
