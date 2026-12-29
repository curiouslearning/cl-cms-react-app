import type { AssetReview, AssetReviewState, CurrentReview, ReviewInput } from '../types'
import { newUuid, type MockDb, type ReviewRecord } from './db'
import { badRequest, type MockRuntime } from './runtime'

/** Git Issue 40: the review states and history of items and their recordings, with the API's rules for a signed-in person. */

const MAX_COMMENT = 500

function newest(db: MockDb, wanted: (review: ReviewRecord) => boolean): (CurrentReview & Pick<ReviewRecord, 'content'>) | undefined {
  for (const review of [...db.reviews].reverse()) {
    if (review.state !== null && wanted(review)) return { state: review.state, reviewedAt: review.createdAt, content: review.content }
  }
  return undefined
}

/** An item's own state, against its content now. */
export function itemReview(db: MockDb, assetId: string, content: string): AssetReviewState {
  const review = newest(db, (r) => r.assetId === assetId && r.audioVersionId === null)
  if (!review) return { state: 'notReviewed', reviewedAt: null, changedSince: false }
  return { state: review.state, reviewedAt: review.reviewedAt, changedSince: review.state !== 'notReviewed' && review.content !== null && review.content !== content }
}

export function recordingReview(db: MockDb, versionId: string): CurrentReview {
  const review = newest(db, (r) => r.audioVersionId === versionId)
  return { state: review?.state ?? 'notReviewed', reviewedAt: review?.reviewedAt ?? null }
}

const view = ({ content: _content, ...review }: ReviewRecord): AssetReview => review

/** An item's entries and its recordings', newest first; contributors do not see who made them. */
export function reviewsOf(rt: MockRuntime, assetId: string): AssetReview[] {
  const entries = rt.db.reviews.filter((r) => r.assetId === assetId).reverse()
  return entries.map(view).map((r) => (rt.user?.role === 'contributor' ? { ...r, createdBy: null } : r))
}

export function addReview(rt: MockRuntime, target: Pick<ReviewRecord, 'assetId' | 'audioVersionId' | 'content'>, input: ReviewInput): AssetReview {
  const comment = input.comment?.trim() || null
  if (comment !== null && comment.length > MAX_COMMENT) throw badRequest(`comment must be at most ${String(MAX_COMMENT)} characters`)
  if (input.state === undefined && comment === null) throw badRequest('Set a state, write a comment, or both')
  if (input.state === 'problemFound' && comment === null) throw badRequest('Say what the problem is')
  const review: ReviewRecord = {
    ...target,
    id: newUuid(rt.db),
    state: input.state ?? null,
    comment,
    via: 'session',
    createdAt: rt.nowIso(),
    createdBy: rt.actor() ?? 'unknown',
  }
  rt.db.reviews.push(review)
  return view(review)
}
