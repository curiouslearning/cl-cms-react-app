import type { ActivityKind, RequirementListSource, RequirementsSummary, TierSummary } from '@/shared/api'

/** Git Issue #46: the page's route. */
export const ACTIVITY_LIBRARY_PATH = '/activity-library'

/** The node picked in the tree, kept in the address (`?engine=&book=&language=`). */
export type Pick =
  | { readonly kind: 'none' }
  | { readonly kind: 'engine'; readonly engine: string }
  | { readonly kind: 'book'; readonly engine: string; readonly book: string }
  | { readonly kind: 'language'; readonly engine: string; readonly book: string | null; readonly language: string }

/** The pick an address names; a language or book without an engine names nothing. */
export function readPick(search: URLSearchParams): Pick {
  const engine = search.get('engine')
  if (!engine) return { kind: 'none' }
  const book = search.get('book') || null
  const language = search.get('language')
  if (language) return { kind: 'language', engine, book, language }
  if (book !== null) return { kind: 'book', engine, book }
  return { kind: 'engine', engine }
}

/** The address of a pick. */
export function pickHref(pick: Pick): string {
  const query = new URLSearchParams()
  switch (pick.kind) {
    case 'none':
      break
    case 'engine':
      query.set('engine', pick.engine)
      break
    case 'book':
      query.set('engine', pick.engine)
      query.set('book', pick.book)
      break
    case 'language':
      query.set('engine', pick.engine)
      if (pick.book !== null) query.set('book', pick.book)
      query.set('language', pick.language)
      break
    default: {
      const exhaustive: never = pick
      return exhaustive
    }
  }
  const search = query.toString()
  return search ? `${ACTIVITY_LIBRARY_PATH}?${search}` : ACTIVITY_LIBRARY_PATH
}

/** Whether two picks name the same node. */
export const sameNode = (a: Pick, b: Pick): boolean => pickHref(a) === pickHref(b)

export const KIND_LABELS: Record<ActivityKind, string> = { game: 'Game', 'book-player': 'Book player' }

/** "v3 · 2 versions", or "No versions". */
export function tierLabel({ count, newest }: TierSummary): string {
  if (newest === null) return 'No versions'
  return `v${String(newest.version)} · ${String(count)} ${count === 1 ? 'version' : 'versions'}`
}

/** "Swahili (sw)", or the code alone for a language that isn't in the languages list. */
export const languageName = (code: string, displayName: string | null): string => (displayName ? `${displayName} (${code})` : code)

/**
 * Where a list comes from, as the requirements screens word it (kept here rather than imported: a feature reaches
 * another only through its index, and #75 retires those screens).
 */
const SOURCE_LABELS: Record<RequirementListSource, string> = {
  admin: 'saved by an admin',
  import: 'imported from a file',
  package: 'from an uploaded ZIP',
  'built-in': 'built-in draft',
  'dry-run': 'dry run, not saved',
}

const rules = (n: number) => `${String(n)} ${n === 1 ? 'rule' : 'rules'}`

/** "Version 2, saved by an admin, 4 rules", "Built-in draft, 3 rules", or that there is none. */
export function requirementsText(summary: RequirementsSummary | null): string {
  if (summary === null) return 'No requirements list in use.'
  if (summary.revision === null) return `Built-in draft, ${rules(summary.ruleCount)}`
  return `Version ${String(summary.revision)}, ${SOURCE_LABELS[summary.source]}, ${rules(summary.ruleCount)}`
}

/** The requirement versions screen of a game's list, or of a book's (`?book=`); the trial screens until #75. */
export const requirementVersionsPath = (engineSlug: string, bookSlug: string | null): string =>
  `/inventory/requirements/${encodeURIComponent(engineSlug)}/versions${bookSlug === null ? '' : `?book=${encodeURIComponent(bookSlug)}`}`

/** Content versions, where editors change settings, notes and versions. */
export const CONTENT_VERSIONS_PATH = '/inventory'
