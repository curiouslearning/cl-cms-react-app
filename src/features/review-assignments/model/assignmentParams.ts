import { LIBRARY_PAGE_SIZE, REVIEW_ASSIGNMENT_STATES, type ReviewAssignmentState } from '@/shared/api'

/** What the list shows, kept in the URL query (Git Issue 62). */
export interface AssignmentsView {
  /** The person's own, or everyone's. */
  readonly mine: boolean
  readonly state: ReviewAssignmentState | null
  /** A language's code. */
  readonly language: string | null
  /** 1-based. */
  readonly page: number
}

export const PAGE_SIZE = LIBRARY_PAGE_SIZE

/** The largest `?page` accepted: a link with more is read as page 1. */
const MAX_PAGE = 1_000_000

/** `assignable`: whether the reader can be assigned a review. The list opens on their own; anyone else has none. */
export function parseView(params: URLSearchParams, assignable: boolean): AssignmentsView {
  const page = Number(params.get('page'))
  return {
    mine: assignable && params.get('assigned') !== 'everyone',
    state: REVIEW_ASSIGNMENT_STATES.find((state) => state === params.get('state')) ?? null,
    language: params.get('language') || null,
    page: Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1,
  }
}

/** The URL query of a view: the values that are not defaults, in a stable order. */
export function writeView(view: AssignmentsView, assignable: boolean): URLSearchParams {
  const params = new URLSearchParams()
  if (assignable && !view.mine) params.set('assigned', 'everyone')
  if (view.state !== null) params.set('state', view.state)
  if (view.language !== null) params.set('language', view.language)
  if (view.page > 1) params.set('page', String(view.page))
  return params
}
