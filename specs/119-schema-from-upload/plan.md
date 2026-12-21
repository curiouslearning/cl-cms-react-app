# Implementation Plan: Schema read from an uploaded game (web)

**Branch**: `119-schema-from-upload-web` | **Date**: 2026-12-21 | **Spec**: [spec.md](spec.md)

## Summary

Decode the engine upload's `schema` notice and show it on the engine card; add `proposal` and `dismissProposal` to
`CmsApi.schemas` (HTTP and mock); show the proposal on the schema builder, open it like an import, dismiss it after a
save or on request; refresh the contract snapshot from the API branch.

## Technical Context

TypeScript 5 strict, React 19, MUI, React Router 7; no new dependency. Tests: Jest, RTL, user-event, jest-axe,
`fakeFetch`, the contract fixture check.

## Constitution Check

I strict types (unions, exhaustive switches). II features: `src/features/upload`, `src/features/apps`,
`src/shared/api`; the upload links to the builder by path. III tests first, each rule once at its lowest layer. V
`Notice`, `Button`, `useConfirm`. VI axe on the note. IX no dependency. Pass.

## Design

- **Client**: `schemaNotice` decoder next to `requirementsNotice`; `uploadResult.schema` with `withDefault(null)`.
  `PackageUploadResult.schema`. `schemaProposal` decoder = import result fields + provenance; `proposal` maps a 404
  `ApiError` to `null`; `dismissProposal` uses `transport.send('DELETE', …)`.
- **Mock**: `MockDb.schemaProposals: SchemaProposalRecord[]` (definition, warnings, provenance); `proposal` answers
  `importFor`-like result: `checkAgainstLatest` with the stored warnings first; `remove` of an app drops its proposal.
  Seed: Feed The Monster's revision 1 definition at version 2.2.0, uploaded by the seeded user.
- **Upload**: `schemaOutcome(notice)` in `uploadRules.ts` → `{tone, text, link?}`; `SchemaNote` beside
  `RequirementsNote` in the engine card.
- **Builder**: the page loads the proposal with the app (a failure → null); `Builder` keeps `proposal` and
  `fromProposal`; "Open the proposal" runs the import path; after a save with `fromProposal`, `dismissProposal`.
- **Contract**: `node scripts/contract/refresh-schemas.mjs --api <API worktree>` (run where the API's `yaml` resolves);
  fixtures `schemaProposalJson`, `uploadResultJson.schema`.
