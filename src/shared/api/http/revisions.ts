import type { RevisionsApi } from '../CmsApi'
import type {
  LiveRevision,
  Revision,
  RevisionAppChange,
  RevisionAppProblem,
  RevisionDetail,
  RevisionLanguageChange,
  RevisionList,
  RevisionListItem,
  RevisionPackChange,
  RevisionPreview,
  RevisionPreviewProblem,
  RevisionWarning,
  RunningRevision,
} from '../types'
import { array, boolean, isRecord, nullable, number, object, oneOf, string, withDefault, type Decoder } from './decode'
import type { Transport } from './transport'

const summary = object({ languageCount: number, appCount: number })
/** `langCode` (spec 025) only comes with `RESTORED_INACTIVE_LANGUAGE` and `PROVENANCE_NOT_RECORDED`: absent stays absent. */
const warning: Decoder<RevisionWarning> = (value, path) => {
  const base = object({ code: string, message: string })(value, path)
  return isRecord(value) && 'langCode' in value ? { ...base, langCode: nullable(string)(value['langCode'], `${path}.langCode`) } : base
}

const revisionFields = {
  number,
  state: oneOf(['running', 'published', 'failed']),
  startedBy: string,
  startedAt: string,
  finishedAt: nullable(string),
  summary: nullable(summary),
  warnings: array(warning),
  // Spec 025: the API before its spec 036 doesn't send it; such a revision is not a rollback.
  rollbackOf: withDefault(nullable(number), null),
}

const revision: Decoder<Revision> = object(revisionFields)

const running: Decoder<RunningRevision> = object({ number, startedBy: string, startedAt: string, releasesAt: string })

const liveRevision: Decoder<LiveRevision> = object({ live: nullable(revision), running: nullable(running) })

// ── Spec 025: history, preview and rollback (the API's spec 036) ──

const listItemFields = { ...revisionFields, error: nullable(object({ code: string, message: string })) }

const listItem: Decoder<RevisionListItem> = object(listItemFields)

const revisionList: Decoder<RevisionList> = object({ items: array(listItem), total: number, limit: number, offset: number })

/** A file's `json` is only present when an admin asked for it: absent stays absent. */
const detailFile: Decoder<{ readonly path: string; readonly json?: unknown }> = (value, path) => {
  const file = object({ path: string })(value, path)
  return isRecord(value) && 'json' in value ? { path: file.path, json: value['json'] } : file
}

const revisionDetail: Decoder<RevisionDetail> = object({ ...listItemFields, files: array(detailFile) })

const changeKind = oneOf(['added', 'dropped', 'changed'])
const packKind = oneOf(['engine', 'core', 'lang'])
const packSide = nullable(object({ id: string, version: nullable(number) }))
const packChange: Decoder<RevisionPackChange> = object({ kind: packKind, from: packSide, to: packSide })
const packRef = object({ id: string, kind: packKind, version: number })

const appChange: Decoder<RevisionAppChange> = object({
  appId: string,
  title: string,
  change: changeKind,
  titleChange: nullable(object({ from: string, to: string })),
  packs: array(packChange),
  fields: array(string),
})

const languageChange: Decoder<RevisionLanguageChange> = object({
  langCode: string,
  change: changeKind,
  reason: nullable(oneOf(['not-active', 'no-visible-apps', 'deleted', 'manifest-in-development'])),
  fields: array(string),
  apps: array(appChange),
  order: nullable(object({ from: array(string), to: array(string) })),
})

/** A known problem with its fields; an unknown code is kept by its code alone (a newer API). */
const appProblem: Decoder<RevisionAppProblem> = (value, path) => {
  const { code } = object({ code: string })(value, path)
  switch (code) {
    case 'missing-runtime':
      return object({ code: oneOf(['missing-runtime']), missing: oneOf(['engine-pack', 'engine-record']) })(value, path)
    case 'invalid-engine-settings':
      return object({ code: oneOf(['invalid-engine-settings']), field: string, reason: string })(value, path)
    case 'missing-book-pack':
      return object({ code: oneOf(['missing-book-pack']), bookSlug: string })(value, path)
    case 'missing-icon':
      return object({ code: oneOf(['missing-icon']), pack: packRef })(value, path)
    case 'pack-not-ready':
      return object({ code: oneOf(['pack-not-ready']), pack: packRef })(value, path)
    default:
      return { code: 'other', sent: code }
  }
}

const previewProblem: Decoder<RevisionPreviewProblem> = object({ langCode: string, appId: string, problem: appProblem })

const revisionPreview: Decoder<RevisionPreview> = object({
  comparedTo: nullable(object({ number, rollbackOf: nullable(number) })),
  summary,
  anythingToPublish: boolean,
  changes: array(languageChange),
  problems: array(previewProblem),
})

/** The v2 Publish (the API's spec 032, contracts/revisions-api.md) and its history and rollback (spec 036). */
export function httpRevisions(transport: Transport): RevisionsApi {
  return {
    live: () => transport.request('GET', '/api/revisions/live', liveRevision),
    // No body (the contract: no body or `{}`; any field is a 400) and the session cookie only (AC10).
    publish: () => transport.request('POST', '/api/revisions', revision),
    preview: () => transport.request('GET', '/api/revisions/preview', revisionPreview),
    list: ({ limit, offset }) =>
      transport.request('GET', '/api/revisions', revisionList, { query: { limit: String(limit), offset: String(offset) } }),
    get: (n, options) =>
      transport.request('GET', `/api/revisions/${String(n)}`, revisionDetail, options?.json === true ? { query: { include: 'json' } } : {}),
    // As publish: no body, session cookie only (the API's spec 036 AC13).
    rollback: (n) => transport.request('POST', `/api/revisions/${String(n)}/rollback`, revision),
  }
}
