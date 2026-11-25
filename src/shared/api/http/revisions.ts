import type { RevisionsApi } from '../CmsApi'
import type { LiveRevision, Revision, RunningRevision } from '../types'
import { array, nullable, number, object, oneOf, string, type Decoder } from './decode'
import type { Transport } from './transport'

const summary = object({ languageCount: number, appCount: number })
const warning = object({ code: string, message: string })

const revision: Decoder<Revision> = object({
  number,
  state: oneOf(['running', 'published', 'failed']),
  startedBy: string,
  startedAt: string,
  finishedAt: nullable(string),
  summary: nullable(summary),
  warnings: array(warning),
})

const running: Decoder<RunningRevision> = object({ number, startedBy: string, startedAt: string, releasesAt: string })

const liveRevision: Decoder<LiveRevision> = object({ live: nullable(revision), running: nullable(running) })

/** The v2 Publish (the API's spec 032, contracts/revisions-api.md). */
export function httpRevisions(transport: Transport): RevisionsApi {
  return {
    live: () => transport.request('GET', '/api/revisions/live', liveRevision),
    // No body (the contract: no body or `{}`; any field is a 400) and the session cookie only (AC10).
    publish: () => transport.request('POST', '/api/revisions', revision),
  }
}
