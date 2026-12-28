import type { AuditLogQuery } from '@/shared/api'

/** What the Audit log shows, kept in the URL query (Git Issue 171). */
export interface AuditView {
  /** 1-based. */
  readonly page: number
  /** The open entry's id. */
  readonly entry: string | null
}

export const DEFAULT_VIEW: AuditView = { page: 1, entry: null }

/** Entries a page (the API's default `limit`). */
export const PAGE_SIZE = 50

/** The largest `?page` accepted: a link with more is read as page 1. */
const MAX_PAGE = 1_000_000

/** Reads the view from the URL; a malformed value falls back to its default. */
export function parseView(params: URLSearchParams): AuditView {
  const page = Number(params.get('page'))
  return {
    page: Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1,
    entry: params.get('entry') || null,
  }
}

/** The URL query of a view: the values that are not defaults, in a stable order. */
export function writeView(view: AuditView): URLSearchParams {
  const params = new URLSearchParams()
  if (view.page > 1) params.set('page', String(view.page))
  if (view.entry !== null) params.set('entry', view.entry)
  return params
}

/** The request for a view's page. */
export function queryOf(view: AuditView): AuditLogQuery {
  return { limit: PAGE_SIZE, offset: (view.page - 1) * PAGE_SIZE }
}

/** The number of pages for `total` matches, at least 1. */
export const pageCount = (total: number): number => Math.max(1, Math.ceil(total / PAGE_SIZE))
