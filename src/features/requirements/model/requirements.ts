import type {
  InventoryItem,
  RequirementAssetType,
  RequirementFailure,
  RequirementListSource,
  RequirementRule,
  RequirementRuleResult,
  RequirementScope,
  RequirementSeverity,
  RequirementStatus,
  RequirementValidation,
  RequirementVersionSummary,
} from '@/shared/api'

/** POC (CLT-129): the requirements screens live under the inventory section (CLT-132's screen isn't built). */
export const REQUIREMENTS_PATH = '/inventory/requirements'

/** CLT-130: a language's asset set and its apps' checks, next to the requirements pages (PIN P5). */
export const LANGUAGE_ASSETS_PATH = `${REQUIREMENTS_PATH}/language-assets`

const bookQuery = (coreSlug: string | null) => (coreSlug === null ? '' : `?book=${encodeURIComponent(coreSlug)}`)

/** The builder for a game or a book; `from` starts it from that version instead of the latest. */
export const builderPath = ({ engineSlug, coreSlug }: RequirementScope, from?: number) => {
  const query = new URLSearchParams()
  if (coreSlug !== null) query.set('book', coreSlug)
  if (from !== undefined) query.set('from', String(from))
  const search = query.toString()
  return `${REQUIREMENTS_PATH}/${encodeURIComponent(engineSlug)}/edit${search ? `?${search}` : ''}`
}

export const versionsPath = ({ engineSlug, coreSlug }: RequirementScope) =>
  `${REQUIREMENTS_PATH}/${encodeURIComponent(engineSlug)}/versions${bookQuery(coreSlug)}`

/** The activity library (Git Issue #75: it took over the Asset requirements page). */
export const ACTIVITY_LIBRARY_PATH = '/activity-library'

/**
 * The game's or the book's node on the activity library (Git Issue #75: it took over the results page). Written out
 * as a path: features link to each other by path, not by import.
 */
export const activityLibraryPath = ({ engineSlug, coreSlug }: RequirementScope) => {
  const query = new URLSearchParams({ engine: engineSlug })
  if (coreSlug !== null) query.set('book', coreSlug)
  return `${ACTIVITY_LIBRARY_PATH}?${query.toString()}`
}

export const scopeName = ({ engineSlug, coreSlug }: RequirementScope) =>
  coreSlug === null ? `game "${engineSlug}"` : `book "${coreSlug}" of game "${engineSlug}"`

export const REQUIREMENT_ASSET_TYPES: readonly RequirementAssetType[] = ['grapheme', 'phoneme', 'syllable', 'word', 'sentence']

export const ASSET_TYPE_LABELS: Record<RequirementAssetType, string> = {
  grapheme: 'Letters',
  phoneme: 'Sounds',
  syllable: 'Syllables',
  word: 'Words',
  sentence: 'Sentences',
}

export const SOURCE_LABELS: Record<RequirementListSource, string> = {
  admin: 'saved by an admin',
  import: 'imported from a file',
  package: 'from an uploaded ZIP',
  'built-in': 'built-in draft',
  'dry-run': 'dry run, not saved',
}

export const STATUS_BADGES: Record<RequirementStatus, 'success' | 'warning' | 'destructive'> = {
  complete: 'success',
  warnings: 'warning',
  blocking: 'destructive',
}

/** A rule as the builder edits it: every field a string, so inputs can be left half-typed. */
export interface RuleDraft {
  readonly key: string
  readonly label: string
  readonly assetType: RequirementAssetType
  readonly tag: string
  readonly usedBy: string
  readonly minCount: string
  readonly audio: 'off' | RequirementSeverity
  readonly maxLength: string
  readonly maxSeverity: RequirementSeverity
  readonly allMustPass: boolean
  readonly maxStones: string
  readonly stonesSeverity: RequirementSeverity
}

export const emptyDraft = (index: number): RuleDraft => ({
  key: `rule-${String(index + 1)}`,
  label: '',
  assetType: 'word',
  tag: '',
  usedBy: '',
  minCount: '0',
  audio: 'blocking',
  maxLength: '',
  maxSeverity: 'warning',
  allMustPass: false,
  maxStones: '',
  stonesSeverity: 'warning',
})

export function draftOf(rule: RequirementRule): RuleDraft {
  const audio = rule.validations.find((v) => v.type === 'audioRequired')
  const max = rule.validations.find((v) => v.type === 'maxTextLength')
  const stones = rule.validations.find((v) => v.type === 'maxStones')
  return {
    key: rule.key,
    label: rule.label,
    assetType: rule.assetType,
    tag: rule.filter.tag ?? '',
    usedBy: rule.filter.usedBy ?? '',
    minCount: String(rule.minCount),
    audio: audio ? audio.severity : 'off',
    maxLength: max?.type === 'maxTextLength' ? String(max.max) : '',
    maxSeverity: max ? max.severity : 'warning',
    allMustPass: rule.allMustPass ?? false,
    maxStones: stones?.type === 'maxStones' ? String(stones.max) : '',
    stonesSeverity: stones ? stones.severity : 'warning',
  }
}

/** Why a rule's number fields can't be sent, by field; empty when they can (finding 10). */
export type DraftProblems = Partial<Record<'minCount' | 'maxLength' | 'maxStones', string>>

const WHOLE_NUMBER = /^\d+$/

/** An empty field is not a number: an emptied minimum count is an error, not 0. */
export function draftProblems(draft: RuleDraft): DraftProblems {
  const minCount = draft.minCount.trim()
  const maxLength = draft.maxLength.trim()
  const maxStones = draft.assetType === 'word' ? draft.maxStones.trim() : ''
  const optional = (value: string) => value === '' || (WHOLE_NUMBER.test(value) && Number(value) >= 1)
  return {
    ...(WHOLE_NUMBER.test(minCount) ? {} : { minCount: 'Enter a whole number, 0 or more' }),
    ...(optional(maxLength) ? {} : { maxLength: 'Enter a whole number, 1 or more, or leave it empty' }),
    ...(optional(maxStones) ? {} : { maxStones: 'Enter a whole number, 1 or more, or leave it empty' }),
  }
}

/** The rule the API takes. Check `draftProblems` first, so every number field parses. */
export function ruleOf(draft: RuleDraft): RequirementRule {
  // Tags filter words only (finding 6); the field is ignored for other item types.
  const tag = draft.assetType === 'word' ? draft.tag.trim() : ''
  const usedBy = draft.usedBy.trim()
  const maxLength = draft.maxLength.trim()
  // Stones are counted for words only; the field is ignored for other item types.
  const maxStones = draft.assetType === 'word' ? draft.maxStones.trim() : ''
  return {
    key: draft.key.trim(),
    label: draft.label.trim(),
    assetType: draft.assetType,
    filter: { ...(tag ? { tag } : {}), ...(usedBy ? { usedBy } : {}) },
    minCount: Number(draft.minCount),
    ...(draft.allMustPass ? { allMustPass: true } : {}),
    validations: [
      ...(draft.audio === 'off' ? [] : [{ type: 'audioRequired' as const, severity: draft.audio }]),
      ...(maxLength ? [{ type: 'maxTextLength' as const, severity: draft.maxSeverity, max: Number(maxLength) }] : []),
      ...(maxStones ? [{ type: 'maxStones' as const, severity: draft.stonesSeverity, max: Number(maxStones) }] : []),
    ],
  }
}

/** The `asset-requirements.json` an engine or book ZIP can carry (D4). PIN D10/A12: the POC's format. */
export const requirementsFile = (note: string, rules: readonly RequirementRule[]) => ({ formatVersion: 1, note, rules })

/** One check, as the rules table says it. */
function describeCheck(v: RequirementValidation): string {
  switch (v.type) {
    case 'audioRequired':
      return `audio (${v.severity})`
    case 'maxTextLength':
      return `at most ${String(v.max)} characters (${v.severity})`
    case 'maxStones':
      return `at most ${String(v.max)} stones (${v.severity})`
    default: {
      const unknown: never = v
      return unknown
    }
  }
}

export function describeChecks(rule: RequirementRule): string {
  const parts = rule.validations.map((v) => describeCheck(v))
  return parts.length ? parts.join(', ') : 'none'
}

/** How many items a rule needs, as the rules table says it. */
export const describeNeeded = (rule: RequirementRule): string =>
  rule.allMustPass === true ? `every item, at least ${String(rule.minCount)}` : String(rule.minCount)

/** One check an item fails, with what was measured, as the results table says it. */
export function describeFailure(check: RequirementFailure['failed'][number]): string {
  switch (check.type) {
    case 'audioRequired':
      return `no recording (${check.severity})`
    case 'maxTextLength':
      return `${String(check.measured ?? 0)} characters (${check.severity})`
    case 'maxStones':
      return check.measured === null || check.measured === 0
        ? `not split into stones yet (${check.severity})`
        : `${String(check.measured)} stones (${check.severity})`
    default: {
      const unknown: never = check.type
      return unknown
    }
  }
}

export function describeFilter(rule: RequirementRule): string {
  const parts = [
    ...(rule.filter.tag ? [`tag "${rule.filter.tag}"`] : []),
    ...(rule.filter.usedBy ? [`used by ${rule.filter.usedBy}`] : []),
  ]
  return parts.length ? parts.join(', ') : 'all'
}

/**
 * A version that came with an uploaded ZIP and isn't used yet (finding 9): the newest package version newer than the
 * active one, or than none. PIN: an admin who went back to an older version on purpose still sees the newer package
 * version as waiting.
 */
export function waitingVersion(versions: readonly RequirementVersionSummary[]): RequirementVersionSummary | null {
  const active = versions.find((version) => version.active)?.revision ?? 0
  return versions.reduce<RequirementVersionSummary | null>(
    (newest, version) =>
      version.source === 'package' && version.revision > active && (newest === null || version.revision > newest.revision) ? version : newest,
    null,
  )
}

/** Where a checked rule comes from (#15): the game's list, or the book's, replacing the game's rule or added to it. */
export const describeOrigin = ({ origin, replaces }: Pick<RequirementRuleResult, 'origin' | 'replaces'>): string =>
  origin === 'engine' ? 'Game' : replaces ? "Book: replaces the game's rule" : 'Book: added'

/** A book with at least one uploaded version: the only kind of book the API checks (N7). */
export interface UploadedBook {
  readonly engineSlug: string
  readonly slug: string
  readonly title: string
}

/** The uploaded books in the inventory, once each, with their titles, in slug order (N7). */
export function uploadedBooks(items: readonly InventoryItem[]): UploadedBook[] {
  const books = new Map<string, UploadedBook>()
  for (const item of items) {
    if (item.kind !== 'core' || item.bookSlug === null) continue
    books.set(`${item.engineSlug}/${item.bookSlug}`, { engineSlug: item.engineSlug, slug: item.bookSlug, title: item.bookTitle ?? item.bookSlug })
  }
  return [...books.values()].sort((a, b) => a.slug.localeCompare(b.slug))
}
