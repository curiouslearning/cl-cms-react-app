import type {
  AppProblem,
  HomeCheckCounts,
  HomeLanguagePart,
  HomeLanguageReadiness,
  HomePendingChange,
  HomePublish,
  HomeSummary,
  ItemKind,
  LanguageStatus,
  RevisionSummary,
} from '@/shared/api'
import type { StatusTone } from '@/shared/ui/status-chip'

/**
 * Git Issue 111 (R-51): the Home page's words, worked out from the summary. Pure, so each sentence is tested without
 * rendering; the components only lay them out.
 */

/** "English", "English and Hausa", "English, Hausa and Swahili". */
function namesOf(languages: readonly HomeLanguageReadiness[]): string {
  return andList(languages.map((l) => l.displayName))
}

export interface CountCard {
  readonly label: string
  readonly value: number
  readonly note: string
  /** The page that holds what is counted. */
  readonly to: string
}

/** The four counts at the top of the page (US2), in the canvas's order. */
export function countCards(summary: HomeSummary): CountCard[] {
  const { languages, missingAudio, uiTextNotApproved, appsThatCannotPublish } = summary.counts
  const unread = summary.languages.filter((l) => l.library === null)
  return [
    {
      label: 'Languages',
      value: languages.draft + languages.active + languages.retired,
      note: `${languages.active} active · ${languages.draft} in setup · ${languages.retired} retired`,
      to: '/languages',
    },
    {
      label: 'Library items missing audio',
      value: missingAudio,
      note:
        unread.length === 0
          ? 'Across the languages in setup or active'
          : `${namesOf(unread)} not counted: ${unread.length === 1 ? 'its' : 'their'} library couldn't be read`,
      to: '/library',
    },
    { label: 'UI text not yet approved', value: uiTextNotApproved, note: 'Strings missing, in draft or out of date', to: '/ui-text?tab=audit' },
    {
      label: "Apps that can't be published",
      value: appsThatCannotPublish,
      note: 'Switched on in an active language, with a problem',
      to: '/publish',
    },
  ]
}

/** "1 string", "3 strings". */
function count(n: number, one: string, many: string): string {
  return `${String(n)} ${n === 1 ? one : many}`
}

/** "a", "a and b", "a, b and c". */
function andList(parts: readonly string[]): string {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

/** A sentence from text the server sent, ending with a full stop. */
function sentence(text: string): string {
  return /[.!?]$/.test(text) ? text : `${text}.`
}

const PACK_KIND: Record<ItemKind, string> = { engine: 'engine', core: 'book', lang: 'language' }

/** Why an app can't be published, in words (Home's own; the app's page says what to do in full). */
export function problemWords(problem: AppProblem): string {
  switch (problem.code) {
    case 'missing-runtime':
      return problem.missing === 'engine-pack' ? 'Its engine has no uploaded ZIP.' : 'Its engine is not set up in the CMS.'
    case 'invalid-engine-settings':
      return sentence(`Its engine setting "${problem.field}" needs fixing: ${problem.reason}`)
    case 'missing-book-pack':
      return `Its book "${problem.bookSlug}" has no uploaded ZIP.`
    case 'missing-icon':
      return `Its ${PACK_KIND[problem.pack.kind]} pack v${String(problem.pack.version)} has no icon.`
    case 'pack-not-ready':
      return `Its ${PACK_KIND[problem.pack.kind]} pack v${String(problem.pack.version)} is not ready yet.`
    case 'other':
      return `It can't be published (${problem.unknownCode}).`
    default: {
      const exhaustive: never = problem
      return exhaustive
    }
  }
}

export interface AttentionItem {
  readonly key: string
  readonly tag: 'Publish' | 'App problem' | 'Library check' | 'UI text'
  readonly tone: StatusTone
  readonly title: string
  readonly lines: readonly string[]
  /** `name` is the link's accessible name: its text, then what it is about, so each link's name is its own. */
  readonly link: { readonly to: string; readonly text: string; readonly name: string }
}

/** "1 language changed", "2 languages added and 1 dropped". */
function changeWords(changes: readonly HomePendingChange[]): string {
  const parts = (['added', 'changed', 'dropped'] as const)
    .map((kind) => [kind, changes.filter((c) => c.change === kind).length] as const)
    .filter(([, n]) => n > 0)
    .map(([kind, n], index) => (index === 0 ? `${count(n, 'language', 'languages')} ${kind}` : `${String(n)} ${kind}`))
  return andList(parts)
}

/**
 * What needs attention (US1), in the order of the spec's clarifications: the waiting publish, each app that can't be
 * published, each short or failed check, each language with UI text gaps. Empty when nothing needs attention.
 */
export function attentionItems(summary: HomeSummary): AttentionItem[] {
  const names = new Map(summary.languages.map((l) => [l.code, l.displayName]))
  // A language the readiness rows don't list shows its code.
  const nameOf = (code: string) => names.get(code) ?? code
  // Two apps of one language may share a title; their links then also name the app id, so each name is its own.
  const shared = (list: readonly { readonly langCode: string; readonly title: string }[]) => {
    const seen = new Map<string, number>()
    for (const app of list) seen.set(`${app.langCode}\u0000${app.title}`, (seen.get(`${app.langCode}\u0000${app.title}`) ?? 0) + 1)
    return (app: { readonly langCode: string; readonly title: string; readonly appId: string }) =>
      (seen.get(`${app.langCode}\u0000${app.title}`) ?? 0) > 1 ? ` (${app.appId})` : ''
  }
  const appSuffix = shared(summary.attention.appProblems)
  const checkSuffix = shared(summary.attention.shortChecks)
  const items: AttentionItem[] = []
  const { pending, running } = summary.publish
  // While a publish runs, the Publish card says so; "waiting" would read as if nobody had started it.
  if (pending?.anythingToPublish && running === null) {
    const since = pending.comparedTo ? ` since revision ${String(pending.comparedTo.number)}.` : '; nothing is live yet.'
    items.push({
      key: 'publish',
      tag: 'Publish',
      tone: 'blue',
      title: 'Changes are waiting to be published',
      lines: [`${changeWords(pending.changes)}${since}`],
      link: { to: '/publish', text: 'Go to Publish', name: 'Go to Publish: the waiting changes' },
    })
  }
  for (const app of summary.attention.appProblems) {
    const text = "Fix on the language's page"
    items.push({
      key: `app:${app.appId}`,
      tag: 'App problem',
      tone: 'red',
      title: `${app.title} can't be published in ${nameOf(app.langCode)}`,
      lines: app.problems.map(problemWords),
      link: { to: `/languages/${encodeURIComponent(app.langCode)}`, text, name: `${text}: ${app.title} in ${nameOf(app.langCode)}${appSuffix(app)}` },
    })
  }
  for (const check of summary.attention.shortChecks) {
    const text = 'See the library check'
    const short = check.status === 'blocking'
    items.push({
      key: `check:${check.appId}`,
      tag: 'Library check',
      tone: 'amber',
      title: `${check.title} in ${nameOf(check.langCode)}: ${short ? 'the library is short' : "the library check couldn't run"}`,
      lines: [
        short
          ? "The language's library doesn't have enough of what this game needs."
          : check.message
            ? sentence(check.message)
            : "The check couldn't run.",
      ],
      link: {
        to: `/inventory/requirements/language-assets?language=${encodeURIComponent(check.langCode)}`,
        text,
        name: `${text}: ${check.title} in ${nameOf(check.langCode)}${checkSuffix(check)}`,
      },
    })
  }
  for (const gap of summary.attention.uiText) {
    const text = 'Open the UI text audit'
    const parts = [
      ...(gap.missing > 0 ? [`${count(gap.missing, 'string', 'strings')} missing`] : []),
      ...(gap.outOfDate > 0 ? [gap.missing > 0 ? `${String(gap.outOfDate)} out of date` : `${count(gap.outOfDate, 'string', 'strings')} out of date`] : []),
    ]
    items.push({
      key: `ui-text:${gap.langCode}`,
      tag: 'UI text',
      tone: 'amber',
      title: `${gap.displayName}: UI text needs translating`,
      lines: [`${andList(parts)}.`],
      link: { to: '/ui-text?tab=audit', text, name: `${text}: ${gap.displayName}` },
    })
  }
  return items
}

export interface PublishWords {
  /** `null` before the first publish. `publishedAt` is shown as a local time; `null` when it wasn't recorded. */
  readonly live: {
    readonly title: string
    readonly rollback: string | null
    readonly publishedAt: string | null
    readonly by: string
    readonly size: string
  } | null
  readonly running: { readonly text: string; readonly startedAt: string } | null
  /** What a publish now would do: `info` when something would change, `muted` when nothing, `error` with no preview. */
  readonly next: { readonly tone: 'info' | 'muted' | 'error'; readonly lines: readonly string[] }
}

/** "2 languages and 6 apps". */
function sizeOf(summary: RevisionSummary): string {
  return `${count(summary.languageCount, 'language', 'languages')} and ${count(summary.appCount, 'app', 'apps')}`
}

/** The Publish card (US3): the live revision, a running publish, and the one line on what a publish now would do. */
export function publishWords(publish: HomePublish): PublishWords {
  const { live, running, pending, pendingError } = publish
  const next: PublishWords['next'] = pending
    ? pending.anythingToPublish
      ? {
          tone: 'info',
          lines: [
            `A publish now: ${sizeOf(pending.summary)} will be live.`,
            `${changeWords(pending.changes)}${pending.comparedTo ? ` since revision ${String(pending.comparedTo.number)}.` : '; nothing is live yet.'}`,
          ],
        }
      : {
          tone: 'muted',
          lines: [
            pending.summary.languageCount === 0
              ? 'Nothing to publish: no language has an app to publish yet.'
              : 'Nothing to publish: the live revision is up to date.',
          ],
        }
    : { tone: 'error', lines: [pendingError ? sentence(`The preview isn't available: ${pendingError.message}`) : "The preview isn't available."] }
  return {
    live: live && {
      title: `Revision ${String(live.number)}`,
      rollback: live.rollbackOf === null ? null : `A rollback to revision ${String(live.rollbackOf)}.`,
      publishedAt: live.publishedAt,
      by: live.publishedBy,
      size: live.summary
        ? `${count(live.summary.languageCount, 'language', 'languages')}, ${count(live.summary.appCount, 'app', 'apps')}.`
        : "Its languages and apps weren't recorded.",
    },
    running: running && { text: `Revision ${String(running.number)} is being published, started by ${running.startedBy}`, startedAt: running.startedAt },
    next,
  }
}

/** The UI text audit's source language: it has no translations, so no share to show. */
const SOURCE_LANGUAGE = 'en'

/** The languages list's words and tones for a status (Home can't import the languages feature's internals). */
const STATUS: Record<LanguageStatus, { readonly label: string; readonly tone: StatusTone }> = {
  draft: { label: 'In setup', tone: 'amber' },
  active: { label: 'Active', tone: 'green' },
  retired: { label: 'Retired', tone: 'grey' },
}

/** A share as a percentage, or why there is none. `percent` drives the bar; `null` draws none. */
export interface ShareCell {
  readonly text: string
  readonly percent: number | null
}

/** Rounded down, so only a complete share reads 100%. */
function share(part: number, total: number): ShareCell {
  // Multiply first: `29 / 100 * 100` is 28.999… in floating point, so dividing first would floor 29% to 28%.
  const percent = Math.floor((part * 100) / total)
  return { text: `${String(percent)}%`, percent }
}

/** A language's library checks in words, from its visible apps' check counts. */
export function checksCell(checks: HomeCheckCounts, failed: readonly HomeLanguagePart[]): { readonly text: string; readonly tone: StatusTone } {
  if (failed.includes('checks')) return { text: "Checks couldn't run", tone: 'amber' }
  const problems = [
    ...(checks.blocking > 0 ? [`${String(checks.blocking)} short`] : []),
    ...(checks.checkFailed > 0 ? [`${String(checks.checkFailed)} couldn't run`] : []),
    ...(checks.warnings > 0 ? [`${String(checks.warnings)} with warnings`] : []),
  ]
  if (problems.length > 0) return { text: problems.join(', '), tone: 'amber' }
  if (checks.complete > 0) {
    const rest = checks.noRequirements > 0 ? `, ${String(checks.noRequirements)} with no requirements` : ''
    return { text: `${String(checks.complete)} complete${rest}`, tone: 'green' }
  }
  return { text: checks.noRequirements > 0 ? 'No requirements set' : 'No apps to check', tone: 'grey' }
}

export interface ReadinessRow {
  readonly code: string
  readonly name: string
  readonly to: string
  readonly status: { readonly label: string; readonly tone: StatusTone }
  readonly items: string
  readonly audio: ShareCell
  readonly uiText: ShareCell
  readonly apps: string
  readonly checks: { readonly text: string; readonly tone: StatusTone }
}

/** The readiness table (US4): one row per language the summary lists, each cell a number or the reason there is none. */
export function readinessRows(languages: readonly HomeLanguageReadiness[]): ReadinessRow[] {
  return languages.map((language) => {
    const { library, uiText } = language
    const unread = "Couldn't be read"
    return {
      code: language.code,
      name: language.displayName,
      to: `/languages/${encodeURIComponent(language.code)}`,
      status: STATUS[language.status],
      items: library === null ? unread : library.items === 0 ? 'No items' : String(library.items),
      audio:
        library === null
          ? { text: unread, percent: null }
          : library.items === 0
            ? { text: 'No items', percent: null }
            : share(library.items - library.missingAudio, library.items),
      uiText:
        uiText === null
          ? { text: language.code === SOURCE_LANGUAGE ? 'Source language' : 'Not in the audit', percent: null }
          : uiText.total === 0
            ? { text: 'No strings', percent: null }
            : share(uiText.approved, uiText.total),
      apps: `${String(language.apps.published)} of ${String(language.apps.total)}`,
      checks: checksCell(language.checks, language.failed),
    }
  })
}
