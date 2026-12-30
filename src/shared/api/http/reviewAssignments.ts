import type { ReviewAssignmentsApi } from '../CmsApi'
import {
  RECORDED_TYPES,
  REVIEW_ASSIGNMENT_STATES,
  REVIEW_CHECKLISTS,
  REVIEW_VERDICTS,
  type AssignableReviewer,
  type CreatedReviewAssignment,
  type ReviewAssignment,
  type ReviewAssignmentItem,
  type ReviewAssignmentItemDetail,
  type ReviewAssignmentWithItems,
  type ReviewCheck,
} from '../types'
import { array, boolean, nullable, object, oneOf, string, withDefault, type Decoder } from './decode'
import { libraryDecoders, page } from './libraryDto'
import { integer } from './schemaDto'
import type { Transport } from './transport'

const reviewers: Decoder<AssignableReviewer[]> = array(object({ id: string, email: string }))

const assignmentFields = {
  id: string,
  language: string,
  title: string,
  checklist: oneOf(REVIEW_CHECKLISTS),
  reviewer: nullable(object({ id: string, email: string, canReview: boolean })),
  dueOn: string,
  state: oneOf(REVIEW_ASSIGNMENT_STATES),
  progress: object({ items: integer, done: integer, problems: integer }),
  createdAt: string,
  createdBy: nullable(string),
}
const assignment: Decoder<ReviewAssignment> = object(assignmentFields)

const check: Decoder<ReviewCheck> = object({
  id: string,
  subject: oneOf(['text', 'recording'] as const),
  soundId: nullable(string),
  verdict: nullable(oneOf(REVIEW_VERDICTS)),
  comment: nullable(string),
  answeredAt: nullable(string),
  // Absent from an API older than the web app.
  answeredBy: withDefault(nullable(string), null),
})
const itemFields = { assetId: string, type: oneOf(RECORDED_TYPES), text: string, deleted: boolean, checks: array(check) }
const item: Decoder<ReviewAssignmentItem> = object(itemFields)
const withItems: Decoder<ReviewAssignmentWithItems> = object({ ...assignmentFields, items: array(item) })
const created: Decoder<CreatedReviewAssignment> = object({ assignment, leftOut: integer })

const itemDetailFields = object({
  ...itemFields,
  gloss: nullable(string),
  imageUrl: nullable(string),
  contentMarker: nullable(string),
  // Absent, as a recording's, from an API older than the web app.
  changedSince: withDefault(boolean, false),
  recordings: array(object({ soundId: nullable(string), label: nullable(string), audioVersionId: string, changedSince: withDefault(boolean, false), fileUrl: string })),
})

/** Git Issue 62: review assignments (cl-cms-express-api `/api/review-assignments`). */
export function httpReviewAssignments(transport: Transport, baseUrl: string): ReviewAssignmentsApi {
  const one = (id: string) => `/api/review-assignments/${encodeURIComponent(id)}`
  const { absolute } = libraryDecoders(baseUrl)
  /** As the library's: an address that is not on the API's own origin is dropped. The recording stays: it is there, only not to be played. */
  const itemDetail: Decoder<ReviewAssignmentItemDetail> = (value, path) => {
    const decoded = itemDetailFields(value, path)
    return {
      ...decoded,
      imageUrl: absolute(decoded.imageUrl, decoded.contentMarker ?? ''),
      recordings: decoded.recordings.map((recording) => ({ ...recording, fileUrl: absolute(recording.fileUrl, '') })),
    }
  }
  return {
    list: ({ language, reviewer, state, limit, offset }) =>
      transport.request('GET', '/api/review-assignments', page(assignment), {
        query: {
          ...(language === undefined ? {} : { language }),
          ...(reviewer === undefined ? {} : { reviewer }),
          ...(state === undefined ? {} : { state }),
          limit: String(limit),
          offset: String(offset),
        },
      }),
    reviewers: () => transport.request('GET', '/api/review-assignments/reviewers', reviewers),
    create: (input) => transport.request('POST', '/api/review-assignments', created, { body: input }),
    get: (id) => transport.request('GET', one(id), withItems),
    update: (id, change) => transport.request('PATCH', one(id), assignment, { body: change }),
    item: (id, assetId) => transport.request('GET', `${one(id)}/items/${encodeURIComponent(assetId)}`, itemDetail),
    answer: (id, checkId, answer) => transport.request('PUT', `${one(id)}/checks/${encodeURIComponent(checkId)}/answer`, assignment, { body: answer }),
  }
}
