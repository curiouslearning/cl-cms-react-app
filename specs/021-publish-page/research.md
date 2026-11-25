# Research: Basic Publish page

## R1: Where the contract lives and which version

- **Decision**: build against cl-cms-express-api `main` (`74fa79b`), spec 032 (`contracts/revisions-api.md`, copied here)
  and `docs/openapi.yaml` (`createRevision`, `getLiveRevision`, schemas `Revision`, `RunningRevision`, `LiveRevision`).
- **Rationale**: CLT-209 is merged there (PR #22); Miguel's hand-off points at the same files.
- **Alternatives**: the Jira text alone (lacks the error details).

## R2: How refusals reach the page

- **Decision**: rely on the existing transport: non-2xx answers become `ApiError` with `status`, `code`, `details` and
  the server's `message`. For a 422 with object `details` (`MISSING_FILES`, `NOTHING_TO_PUBLISH`, `V2_INVALID_FILE`)
  `issues` stays empty and the message is kept as sent. 401 becomes `SessionExpiredError` (central handling); no answer
  becomes `NetworkError`.
- **Rationale**: no transport change; `details` is read by a typed reader in `shared/api` (as `schemaErrors.ts` does
  for schema codes).
- **Alternatives**: decode errors inside `http/revisions.ts` (would make the mock duplicate it).

## R3: AC3 amendment and `PUBLISH_TAKEN_OVER` (spec D1, D3)

- **Decision**: "live changed" = `details.liveChanged === true` on any code, or `PUBLISH_TAKEN_OVER` with a non-empty
  `written` or `indexWritten: true`. The count is `written.length`.
- **Rationale**: the contract says written language files "are live when `liveChanged` is true"; `PUBLISH_TAKEN_OVER`
  has no `liveChanged` but reports `written`/`indexWritten`, so the page must not say "did not change" when they show
  writes. Flagged for Miguel.
- **Alternatives**: treat `PUBLISH_TAKEN_OVER` as unchanged (could mislead the editor, the risk the amendment exists
  to prevent).

## R4: No answer to the POST (spec D2)

- **Decision**: say the outcome is unknown and re-read the live status.
- **Rationale**: the publish runs synchronously on the server; a dropped connection does not mean it failed.

## R5: Sending the POST

- **Decision**: `transport.request('POST', '/api/revisions', revision)` without `body`: no body, no `Content-Type`,
  `credentials: 'include'`, no `Authorization` header (the transport never sets one).
- **Rationale**: the contract accepts "no body or `{}`"; a body would risk 400/415.

## R6: Hiding the banner on this page only (spec D6)

- **Decision**: `DeliveryBannerSlot` (app shell) checks `useLocation().pathname` and renders nothing for `/publish`.
- **Rationale**: AC8 says "on this page"; the other pages keep the banner until CLT-221 deletes it. The shell owns the
  slot, so the check belongs there, not in the feature.
- **Alternatives**: a context flag set by the page (more moving parts); removing the banner everywhere (CLT-221's job).

## R7: Times and the confirm

- **Decision**: `LocalTime` for times (as tables elsewhere), the shared `useConfirm` dialog (lazy, axe-checked).
