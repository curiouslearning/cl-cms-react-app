import type { AssetReview, CurrentReview, ReviewInput } from '../types'
import { newUuid, type MockDb, type ReviewRecord } from './db'
import { badRequest, type MockRuntime } from './runtime'

/** Git Issue 40: the review states and history of items and their recordings, with the API's rules for a signed-in person. */

const MAX_COMMENT = 500

/** The state the newest of these entries set, against the item's content now. */
function current(db: MockDb, content: string, wanted: (review: ReviewRecord) => boolean): CurrentReview {
  const review = [...db.reviews].reverse().find((r) => r.state !== null && wanted(r))
  const state = review?.state ?? 'notReviewed'
  return { state, reviewedAt: review?.createdAt ?? null, changedSince: state !== 'notReviewed' && review != null && review.content !== null && review.content !== content }
}

export const itemReview = (db: MockDb, assetId: string, content: string): CurrentReview => current(db, content, (r) => r.assetId === assetId && r.audioVersionId === null)

export const recordingReview = (db: MockDb, versionId: string, content: string): CurrentReview => current(db, content, (r) => r.audioVersionId === versionId)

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
