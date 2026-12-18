import type {
  ActivityKind,
  AppProblem,
  AppState,
  LanguageAppAssetCheck,
  LanguageAppCheckStatus,
  RequirementCheck,
  RequirementAssetType,
  RequirementFailure,
  RequirementListSource,
  RequirementsSummary,
  TierSummary,
} from '@/shared/api'
import type { StatusTone } from '@/shared/ui/status-tones'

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
 * another only through its index).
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

/** The requirement versions screen of a game's list, or of a book's (`?book=`); it stays while #75's open question is open. */
export const requirementVersionsPath = (engineSlug: string, bookSlug: string | null): string =>
  `/inventory/requirements/${encodeURIComponent(engineSlug)}/versions${bookSlug === null ? '' : `?book=${encodeURIComponent(bookSlug)}`}`

/**
 * Language assets: a language's asset set across its published apps, and the download size (Git Issue #75). It carries
 * the game and the book the link is on, so its "Back to the activity library" returns to the same tier.
 */
export function languageAssetsPath(langCode: string, engineSlug: string, bookSlug: string | null): string {
  const query = new URLSearchParams({ language: langCode, engine: engineSlug })
  if (bookSlug !== null) query.set('book', bookSlug)
  return `/inventory/requirements/language-assets?${query.toString()}`
}

/** Content versions, where editors change settings, notes and versions. */
export const CONTENT_VERSIONS_PATH = '/inventory'

export const APP_STATE_LABELS: Record<AppState, string> = { on: 'On', off: 'Off', removed: 'Removed' }

const PACK_KINDS = { engine: 'Engine', core: 'Book', lang: 'Language' } as const

/** Why the next Publish doesn't ship an app, in a few words; an unknown code (the API's list is open) is named. */
export function appProblemText(problem: AppProblem): string {
  switch (problem.code) {
    case 'missing-runtime':
      return problem.missing === 'engine-pack' ? 'No engine version uploaded' : 'The engine is not set up'
    case 'invalid-engine-settings':
      return `Engine setting ${problem.field}: ${problem.reason}`
    case 'missing-book-pack':
      return `No version of the book “${problem.bookSlug}” uploaded`
    case 'missing-icon':
      return `${PACK_KINDS[problem.pack.kind]} pack v${String(problem.pack.version)} has no icon`
    case 'pack-not-ready':
      return `${PACK_KINDS[problem.pack.kind]} pack v${String(problem.pack.version)} is not ready yet`
    case 'other':
      return `Can’t be published (${problem.unknownCode})`
    default: {
      const exhaustive: never = problem
      return exhaustive
    }
  }
}

export const ASSET_TYPE_LABELS: Record<RequirementAssetType, string> = {
  grapheme: 'Letters',
  phoneme: 'Sounds',
  syllable: 'Syllables',
  word: 'Words',
  sentence: 'Sentences',
}

/** A check's or a rule's status: its words and its tone (never colour alone). */
export const CHECK_STATUS: Record<LanguageAppCheckStatus, { readonly label: string; readonly tone: StatusTone }> = {
  complete: { label: 'Complete', tone: 'green' },
  warnings: { label: 'Warnings', tone: 'amber' },
  blocking: { label: 'Blocking', tone: 'red' },
  'no-requirements': { label: 'No requirements', tone: 'grey' },
  'check-failed': { label: 'Check failed', tone: 'grey' },
}

/** What the library check shows: a tier's per-app check, or the requirements check of any language (Git Issue #75). */
export interface LibraryCheckResult {
  readonly status: LanguageAppAssetCheck['status']
  readonly message: LanguageAppAssetCheck['message']
  readonly book: LanguageAppAssetCheck['book']
  readonly rules: LanguageAppAssetCheck['rules']
}

/**
 * The requirements check (`GET …/check`, the check path for a language with no versions or no app, Git Issue #75, US6)
 * as the library check shows it: the same counts and statuses, the failing items by key.
 */
export function checkFromRequirements(check: RequirementCheck): LibraryCheckResult {
  return {
    status: check.status,
    message: null,
    book: check.coreSlug,
    rules: check.rules.map((rule) => ({
      key: rule.key,
      label: rule.label,
      assetType: rule.assetType,
      needed: rule.needed,
      matching: rule.matching,
      passing: rule.passing,
      short: rule.short,
      status: rule.status,
      note: rule.note,
      failing: rule.failures.map((failure) => ({ key: failure.key, text: failure.text, failed: failure.failed })),
    })),
  }
}

/** One failed check of an item: "no audio", "too long, 14 characters (warning)". */
export function failureText({ type, severity, measured }: RequirementFailure['failed'][number]): string {
  const what =
    type === 'audioRequired'
      ? 'no audio'
      : type === 'maxTextLength'
        ? `too long${measured === null ? '' : `, ${String(measured)} characters`}`
        : `too many stones${measured === null ? '' : `, ${String(measured)}`}`
  return severity === 'warning' ? `${what} (warning)` : what
}
