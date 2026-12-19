import type {
  RevisionAppProblem,
  RevisionLanguageChange,
  RevisionPackChange,
  RevisionPackKind,
  RevisionPackSide,
  RevisionPreview,
  RevisionSummary,
} from '@/shared/api'

/** A publish preview in plain words (spec 025, AC1, AC3, I13). Pure: the preview card renders what this returns. */

const plural = (count: number, one: string, many: string) => `${String(count)} ${count === 1 ? one : many}`

/** What the preview compares with (FR-002). */
export function comparedToText(comparedTo: RevisionPreview['comparedTo']): string {
  if (comparedTo === null) return 'Nothing published yet: everything below would be new.'
  const rollback = comparedTo.rollbackOf === null ? '' : `, a rollback of revision ${String(comparedTo.rollbackOf)}`
  return `Compared with the live revision ${String(comparedTo.number)}${rollback}.`
}

/** "2 languages and 5 apps will be live." (AC3). */
export function liveCountsText(summary: RevisionSummary): string {
  return `${plural(summary.languageCount, 'language', 'languages')} and ${plural(summary.appCount, 'app', 'apps')} will be live.`
}

const FIELDS: Readonly<Record<string, string>> = {
  nativeName: 'native name',
  englishName: 'English name',
  direction: 'text direction',
  userType: 'user type',
  cacheable: 'offline caching',
  url: 'URL',
}

/** Changed fields in plain words; a field the page doesn't know is shown as sent. */
export function fieldList(fields: readonly string[]): string {
  return fields.map((field) => FIELDS[field] ?? field).join(', ')
}

const DROP_REASONS = {
  'not-active': 'no longer Active',
  'no-visible-apps': 'no app can be published',
  deleted: 'deleted from the CMS',
  'manifest-in-development': 'its language manifest is in Development',
} as const

/** "Added", "Dropped: no longer Active", "Changed: name, assets" (FR-003). */
export function languageChangeText(change: RevisionLanguageChange): string {
  switch (change.change) {
    case 'added':
      return 'Added'
    case 'dropped':
      return change.reason === null ? 'Dropped' : `Dropped: ${DROP_REASONS[change.reason]}`
    case 'changed':
      return change.fields.length > 0 ? `Changed: ${fieldList(change.fields)}` : 'Changed'
    default: {
      const exhaustive: never = change.change
      return exhaustive
    }
  }
}

const PACK_NAMES: Readonly<Record<RevisionPackKind, string>> = { engine: 'engine', core: 'core', lang: 'language' }

const side = (pack: RevisionPackSide | null) =>
  pack === null ? 'none' : pack.version === null ? pack.id : `${pack.id} v${String(pack.version)}`

/** "Language pack: p1 v2 → p2" (FR-004). */
export function packChangeText(change: RevisionPackChange): string {
  const name = PACK_NAMES[change.kind]
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} pack: ${side(change.from)} → ${side(change.to)}`
}

/** Why an app can't be published (FR-005, I13). */
export function problemText(problem: RevisionAppProblem): string {
  switch (problem.code) {
    case 'missing-runtime':
      return problem.missing === 'engine-pack' ? 'Its engine has no uploaded pack.' : 'Its engine is not registered in the CMS.'
    case 'invalid-engine-settings':
      return `Its engine setting "${problem.field}" is invalid: ${problem.reason}.`
    case 'missing-book-pack':
      return `The book "${problem.bookSlug}" has no uploaded pack.`
    case 'missing-icon':
      return `Its ${PACK_NAMES[problem.pack.kind]} pack ${problem.pack.id} v${String(problem.pack.version)} has no icon.`
    case 'pack-not-ready':
      return `Its ${PACK_NAMES[problem.pack.kind]} pack ${problem.pack.id} v${String(problem.pack.version)} is not ready.`
    case 'other':
      return `Problem: ${problem.sent}`
    default: {
      const exhaustive: never = problem
      return exhaustive
    }
  }
}
