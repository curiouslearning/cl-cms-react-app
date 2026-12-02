# Data model: Publish page: preview, history and rollback

Client types (`src/shared/api/types.ts`), as the copied contract defines them.

- **Revision** (spec 021) + `rollbackOf: number | null`.
- **RevisionWarning** + `langCode?: string | null` (`RESTORED_INACTIVE_LANGUAGE`).
- **RevisionListItem** = Revision + `error: { code, message } | null`.
- **RevisionList** `{ items: RevisionListItem[], total, limit, offset }`.
- **RevisionDetail** = RevisionListItem + `files: { path, json? }[]`.
- **RevisionPreview** `{ comparedTo: { number, rollbackOf } | null, summary, anythingToPublish, changes:
  RevisionLanguageChange[], problems: RevisionPreviewProblem[] }`.
- **RevisionLanguageChange** `{ langCode, change: 'added' | 'dropped' | 'changed', reason: 'not-active' |
  'no-visible-apps' | 'deleted' | null, fields: string[], apps: RevisionAppChange[], order: { from, to } | null }`.
- **RevisionAppChange** `{ appId, title, change, titleChange: { from, to } | null, packs: RevisionPackChange[],
  fields: string[] }`.
- **RevisionPackChange** `{ kind: 'engine' | 'core' | 'lang', from: { id, version: number | null } | null, to: … }`.
- **RevisionPreviewProblem** `{ langCode, appId, problem }`, `problem` one of `missing-runtime { missing }`,
  `invalid-engine-settings { field, reason }`, `missing-book-pack { bookSlug }`, `missing-icon { pack }`,
  `pack-not-ready { pack }` (`pack`: `{ id, kind, version }`), or an unknown code kept as `{ code }`.

Mock (`src/shared/api/mock/db.ts`): `RevisionsRecord.list` holds `RevisionListItem`s; `files` maps a published
revision's number to its apps `{ langCode, appId, title }[]`; `preview` is a staged preview or null.

Page state: live / preview / first history page (`useAsync` each), extra history pages, the last action's outcome
(published, publish failed, rolled back, rollback failed), `busy`.
