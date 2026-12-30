import type { LibraryApi, LibraryQuery } from '../CmsApi'
import { LIBRARY_PAGE_SIZE } from '../types'
import { array } from './decode'
import { assetReview, createdSnapshot, libraryDecoders, librarySnapshot, librarySnapshotDetail, librarySummary, page, recordingWorklist } from './libraryDto'
import { usage } from './schemaDto'
import type { Transport } from './transport'

const assetPath = (id: string) => `/api/library/assets/${encodeURIComponent(id)}`
/** Git Issue 83: a media draft's review routes. */
const draftPath = (id: string) => `/api/library/media-drafts/${encodeURIComponent(id)}`

/** The query string of a list request: unset values are left out (contract §2). */
function assetsQuery(q: LibraryQuery): Record<string, string> {
  const query: Record<string, string> = { language: q.language, type: q.type }
  if (q.q !== undefined && q.q !== '') query['q'] = q.q
  if (q.tag !== undefined) query['tag'] = q.tag
  if (q.audio !== undefined) query['audio'] = q.audio
  if (q.mediaDrafts !== undefined) query['mediaDrafts'] = q.mediaDrafts
  if (q.review !== undefined) query['review'] = q.review
  if (q.usedBy !== undefined) query['usedBy'] = q.usedBy
  if (q.sort !== undefined) query['sort'] = q.sort
  query['limit'] = String(q.limit ?? LIBRARY_PAGE_SIZE)
  if (q.offset !== undefined) query['offset'] = String(q.offset)
  return query
}

/** The language library (contract §2 and §3: `/api/library`). */
export function httpLibrary(transport: Transport, baseUrl: string): LibraryApi {
  const { asset, detail, mediaDraft, audioVersions } = libraryDecoders(baseUrl)
  return {
    summary: (language) => transport.request('GET', '/api/library/summary', librarySummary, { query: { language } }),
    assets: (query) => transport.request('GET', '/api/library/assets', page(asset), { query: assetsQuery(query) }),
    asset: (id) => transport.request('GET', assetPath(id), detail),
    usages: (id) => transport.request('GET', `${assetPath(id)}/usages`, array(usage)),
    createSnapshot: (languageCode) => transport.request('POST', '/api/library/snapshots', createdSnapshot, { body: { languageCode } }),
    latestSnapshot: (language) => transport.request('GET', '/api/library/snapshots/latest', librarySnapshotDetail, { query: { language } }),
    snapshot: (id) => transport.request('GET', `/api/library/snapshots/${encodeURIComponent(id)}`, librarySnapshotDetail),
    snapshots: (language, paging = {}) =>
      transport.request('GET', '/api/library/snapshots', page(librarySnapshot), {
        query: {
          language,
          ...(paging.limit === undefined ? {} : { limit: String(paging.limit) }),
          ...(paging.offset === undefined ? {} : { offset: String(paging.offset) }),
        },
      }),
    acceptMediaDraft: (id) => transport.request('POST', `${draftPath(id)}/accept`, mediaDraft),
    discardMediaDraft: (id) => transport.request('POST', `${draftPath(id)}/discard`, mediaDraft),
    worklist: (language, query = {}) =>
      transport.request('GET', `/api/languages/${encodeURIComponent(language)}/worklist`, recordingWorklist, {
        query: {
          ...(query.type === undefined ? {} : { type: query.type }),
          ...(query.neededBy === undefined ? {} : { neededBy: query.neededBy }),
          limit: String(query.limit ?? LIBRARY_PAGE_SIZE),
          ...(query.offset === undefined ? {} : { offset: String(query.offset) }),
        },
      }),
    audioVersions: (id) => transport.request('GET', `${assetPath(id)}/audio-versions`, audioVersions),
    reviews: (id) => transport.request('GET', `${assetPath(id)}/reviews`, page(assetReview), { query: { limit: '200' } }),
    addReview: (id, input) => transport.request('POST', `${assetPath(id)}/reviews`, assetReview, { body: input }),
    addRecordingReview: (versionId, input) => transport.request('POST', `/api/library/audio-versions/${encodeURIComponent(versionId)}/reviews`, assetReview, { body: input }),
  }
}
