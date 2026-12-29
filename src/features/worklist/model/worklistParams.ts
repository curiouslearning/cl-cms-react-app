import { LIBRARY_PAGE_SIZE, RECORDED_TYPES, type RecordedType, type WorklistItem } from '@/shared/api'

/** What the recording worklist shows, kept in the URL query (Git Issue 41). */
export interface WorklistView {
  readonly type: RecordedType | null
  /** `'any'` (what some game needs) or a game's id. */
  readonly neededBy: 'any' | string | null
  /** 1-based. */
  readonly page: number
}

export const DEFAULT_VIEW: WorklistView = { type: null, neededBy: null, page: 1 }

export const PAGE_SIZE = LIBRARY_PAGE_SIZE

/** The largest `?page` accepted: a link with more is read as page 1. */
const MAX_PAGE = 1_000_000

/** Reads the view from the URL; an unknown or malformed value falls back to its default. */
export function parseView(params: URLSearchParams): WorklistView {
  const page = Number(params.get('page'))
  return {
    type: RECORDED_TYPES.find((type) => type === params.get('type')) ?? null,
    neededBy: params.get('neededBy') || null,
    page: Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1,
  }
}

/** The URL query of a view: the values that are not defaults, in a stable order. */
export function writeView(view: WorklistView): URLSearchParams {
  const params = new URLSearchParams()
  if (view.type !== null) params.set('type', view.type)
  if (view.neededBy !== null) params.set('neededBy', view.neededBy)
  if (view.page > 1) params.set('page', String(view.page))
  return params
}

/** Each kind's words, and its tab in the library. */
export const KINDS: Record<RecordedType, { readonly one: string; readonly many: string; readonly tab: string }> = {
  grapheme: { one: 'Letter', many: 'Letters', tab: 'letters' },
  syllable: { one: 'Syllable', many: 'Syllables', tab: 'syllables' },
  word: { one: 'Word', many: 'Words', tab: 'words' },
  sentence: { one: 'Sentence', many: 'Sentences', tab: 'sentences' },
}

/** The item's panel in the library, where its drafts are reviewed and its sounds are added. */
export function libraryPath({ type, id }: Pick<WorklistItem, 'type' | 'id'>): string {
  return `/library?tab=${KINDS[type].tab}&asset=${encodeURIComponent(id)}`
}
