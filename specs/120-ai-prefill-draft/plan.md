# Implementation Plan: AI pre-fill lands as a draft (web)

**Branch**: `120-ai-prefill-draft-web` | **Date**: 2026-12-21 | **Spec**: [spec.md](spec.md)

## Summary

Decode the draft fields, add `draft` to `appContents.get` and `acceptDraft`/`discardDraft` to the client, give the
mock the API's draft rules and one seeded draft, show a draft note and a "Draft, not live" banner with Accept and
Discard on the content page, mark documents with drafts in the contents table, and name drafts in the version history.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19 · **Dependencies**: MUI, React Router 7; no new dependency ·
**Testing**: Jest, React Testing Library, user-event, jest-axe, `fakeFetch`, the contract fixture check ·
**Constraints**: only routes of the API's `docs/openapi.yaml` on branch `120-ai-prefill-draft`; theme tokens; one write
at a time.

## Constitution Check

- I Strict types: `DraftStatus` union, exhaustive switches. II Features: `src/features/apps` and `src/shared/api`.
  III Tests first, colocated, each rule once at its lowest layer (the words in `model/drafts.spec.ts`, the panel in
  its component spec, the page spec only the wiring). V `Button`, `useConfirm`, `useToast`, `StatusChip`. VI axe on the
  panel and the confirmation. VII No new lazy boundary. IX No dependency. Pass.

## Design

- **R1 Client**: `withDefault(array(draftContentVersion), [])` for `drafts`; `withDefault(nullable(oneOf(DRAFT_STATUSES)),
  null)` for `draftStatus`; `reviewedBy`/`reviewedAt` likewise; `source` gains `accepted`. `get(…, { draft: true })`
  sends `draft=true`; `acceptDraft` and `discardDraft` POST and decode the content and the version summary.
- **R2 Contract**: refresh `src/test/contract/openapi-schemas.json` from the API branch's `docs/openapi.yaml` with
  `scripts/contract/refresh-schemas.mjs`; the fixtures gain the new fields.
- **R3 Mock**: `ContentVersionRecord.draftStatus`, `reviewedBy`, `reviewedAt`; `liveVersions` and the newest live skip
  drafts; the default shown falls back to the newest pending draft; the mirror follows; accept re-validates against the
  draft's revision and writes a live version (`source: accepted`, based on the draft) and marks the draft; discard
  marks it. The mock has no bearer caller, so it makes no draft from a write; `seedApps` holds one pending draft.
- **R4 Words** (`model/drafts.ts`): the history words per status, the note's sentence, the banner's text.
- **R5 Screen**: `versions/DraftReview.tsx`: the note (list of pending drafts with "View draft") and, when the shown
  version is a draft, the banner with "Accept draft", "Discard draft" and "Back to the live version". The content page
  reads `?draft=true`, loads with `{ draft: true }`, keeps the form read only on a draft, and reloads after a review.
- **R6 Table**: a `StatusChip` "Draft waiting for review" beside the name when `drafts` is not empty.

## Libraries

None added.
