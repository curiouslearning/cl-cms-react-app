# Data model: Basic Publish page

Client types (`src/shared/api/types.ts`), mirroring the API's schemas ([contracts/revisions-api.md](contracts/revisions-api.md)).

| Type | Fields |
| --- | --- |
| `RevisionState` | `'running' \| 'published' \| 'failed'` |
| `RevisionSummary` | `languageCount: number`, `appCount: number` |
| `RevisionWarning` | `code: string` (`CDN_PURGE_FAILED` known; others kept as text), `message: string` |
| `Revision` | `number`, `state`, `startedBy` (email), `startedAt`, `finishedAt: string \| null`, `summary: RevisionSummary \| null`, `warnings: RevisionWarning[]` |
| `RunningRevision` | `number`, `startedBy`, `startedAt`, `releasesAt` |
| `LiveRevision` | `live: Revision \| null`, `running: RunningRevision \| null` |
| `MissingFile` | `path`, `kind` (`lang-pack \| engine-pack \| core-pack \| icon`, other strings kept), `langCode \| null`, `appId \| null`, `engine \| null`, `packId \| null` |

## Publish refusal (`src/shared/api/revisionErrors.ts`)

`PublishError`, discriminated by `code`:

| code | fields |
| --- | --- |
| `PUBLISH_RUNNING` | `running: { number, startedBy, startedAt } \| null` |
| `PUBLISH_TAKEN_OVER` | `revision`, `written: string[]`, `indexWritten: boolean` |
| `NOTHING_TO_PUBLISH` | `revision` |
| `MISSING_FILES` | `revision`, `missing: MissingFile[]` |
| `V2_INVALID_FILE` | `revision` |
| `STORAGE_UNAVAILABLE`, `PUBLISH_INTERRUPTED` | `revision`, `written`, `liveChanged` |
| `PUBLISH_WRITE_FAILED` | `revision`, `written`, `liveChanged` |
| `other` | `status: number \| null` |
| `no-answer` | — |

Every variant carries the server's `message`. `revision` is `number | null` (missing tolerated).

## Page outcome (`src/features/publish/model/publishOutcome.ts`)

`FailureView`: `headline` (plain sentence), `next` (what to do, optional), `missing: MissingFile[]`,
`live: 'unchanged' | 'changed' | 'unknown'`, `changedCount: number`.

Rule: `changed` when `liveChanged === true`, or `PUBLISH_TAKEN_OVER` with `written.length > 0 || indexWritten`;
`unknown` for `no-answer`; else `unchanged`.

## Mock state (`src/shared/api/mock/db.ts`)

`revisions: { list: Revision[]; running: RunningRevision | null; nextFailure: MockRevisionFailure | null }`, where
`MockRevisionFailure = { status, code, message, details }`. `live` = the published revision with the highest number.
Each publish attempt takes the next number (failed ones too, as the API).
