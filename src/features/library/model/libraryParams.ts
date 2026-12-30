import { LIBRARY_PAGE_SIZE, REVIEW_STATES, type AssetType, type ReviewState } from '@/shared/api'
import { truncate } from '@/shared/lib/text'

import { ASSET_TABS, DEFAULT_TAB, tabOf, type AssetTabId } from './assetTypes'

export type { AssetTabId }

/** What the Language library shows, kept in the URL query (spec 016, FR-004). */
export interface LibraryView {
  readonly tab: AssetTabId
  readonly audio: 'any' | 'missing' | 'linked'
  /** Git Issue 83: the items with a picture or recording waiting for review (`pending`), or without (`none`). */
  readonly mediaDrafts: 'any' | 'pending' | 'none'
  /** Git Issue 40: the items in this review state, or (`changed`) those that changed since their review. */
  readonly review: 'any' | ReviewState | 'changed'
  /** `'any'`, `'none'` or an app id. */
  readonly usedBy: 'any' | 'none' | string
  /** At most 100 characters. */
  readonly q: string
  /** 1-based. */
  readonly page: number
  /** The selected asset's id. */
  readonly asset: string | null
}

export const MAX_QUERY_LENGTH = 100

/** The largest `?page` accepted: a link with more is read as page 1. */
export const MAX_PAGE = 1_000_000

export const DEFAULT_VIEW: LibraryView = { tab: DEFAULT_TAB, audio: 'any', mediaDrafts: 'any', review: 'any', usedBy: 'any', q: '', page: 1, asset: null }

/** A review state or `changed`, or `any` for every other value. */
export const reviewOf = (value: string | null): LibraryView['review'] => (value === 'changed' ? value : (REVIEW_STATES.find((state) => state === value) ?? 'any'))

/** Reads the view from the URL; an unknown or malformed value falls back to its default. */
export function parseView(params: URLSearchParams): LibraryView {
  const tab = ASSET_TABS.find((t) => t.id === params.get('tab'))?.id ?? DEFAULT_TAB
  const audioParam = params.get('audio')
  const audio = audioParam === 'missing' || audioParam === 'linked' ? audioParam : 'any'
  const draftsParam = params.get('mediaDrafts')
  const mediaDrafts = draftsParam === 'pending' || draftsParam === 'none' ? draftsParam : 'any'
  const usedByParam = params.get('usedBy')
  const usedBy = usedByParam === null || usedByParam === '' ? 'any' : usedByParam
  const page = Number(params.get('page'))
  return {
    tab,
    audio,
    mediaDrafts,
    review: reviewOf(params.get('review')),
    usedBy,
    q: truncate(params.get('q') ?? '', MAX_QUERY_LENGTH),
    page: Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1,
    asset: params.get('asset') || null,
  }
}

/** The URL query of a view: the tab always, then the values that are not defaults, in a stable order. */
export function writeView(view: LibraryView): URLSearchParams {
  const params = new URLSearchParams()
  params.set('tab', view.tab)
  if (view.audio !== 'any') params.set('audio', view.audio)
  if (view.mediaDrafts !== 'any') params.set('mediaDrafts', view.mediaDrafts)
  if (view.review !== 'any') params.set('review', view.review)
  if (view.usedBy !== 'any') params.set('usedBy', view.usedBy)
  if (view.q !== '') params.set('q', truncate(view.q, MAX_QUERY_LENGTH))
  if (view.page > 1) params.set('page', String(view.page))
  if (view.asset !== null) params.set('asset', view.asset)
  return params
}

/** Another tab clears the filters, the page and the selection. */
export function withTab(view: LibraryView, tab: AssetTabId): LibraryView {
  return { ...DEFAULT_VIEW, tab, ...(view.tab === tab ? view : {}) }
}

export function typeOf(tab: AssetTabId): AssetType {
  return tabOf(tab).type
}

/** Rows per page (the contract's default `limit`). */
export const PAGE_SIZE = LIBRARY_PAGE_SIZE

/** The `offset` of a 1-based page. */
export const offsetOf = (page: number): number => (page - 1) * PAGE_SIZE

/** The number of pages for `total` matches, at least 1. */
export const pageCount = (total: number): number => Math.max(1, Math.ceil(total / PAGE_SIZE))
