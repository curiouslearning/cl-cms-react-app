import type { MissingFile, Revision, RevisionWarning } from '@/shared/api'
import type { PublishError } from '@/shared/api/revisionErrors'

/**
 * A publish's outcome in plain words (spec 021, AC2 to AC6, AC3 as amended by the CLT-209 hand-off). Pure: the page
 * renders what this returns.
 */

/** Said after every refusal that wrote nothing (AC3). */
export const UNCHANGED = 'The live content did not change.'

/** Said for the CDN purge warning (AC6). */
export const CDN_NOTE = 'Devices may take a few minutes to see the change.'

/** Whether app users get something new: nothing was written, some files were (D1), or no answer came (D2). */
export type LiveEffect = 'unchanged' | 'changed' | 'unknown'

export interface FailureView {
  /** What happened. */
  readonly headline: string
  /** When a running publish started (`PUBLISH_RUNNING`), to show as a time. */
  readonly since: string | null
  /** What to do next, when the live sentence doesn't already say it. */
  readonly next: string | null
  /** The files a `MISSING_FILES` lists. */
  readonly missing: readonly MissingFile[]
  readonly live: LiveEffect
  /** "The live content did not change.", the part-way sentence, or nothing when the outcome is unknown. */
  readonly liveText: string | null
}

const plural = (count: number, one: string, many: string) => `${String(count)} ${count === 1 ? one : many}`

/** D1: files were written when the contract says so (`liveChanged`), or a taken-over publish reports writes. */
function liveEffect(error: PublishError): LiveEffect {
  if (error.code === 'no-answer' || error.code === 'unknown') return 'unknown'
  if (error.liveChanged) return 'changed'
  if (error.code === 'PUBLISH_TAKEN_OVER' && (error.written.length > 0 || error.indexWritten)) return 'changed'
  return 'unchanged'
}

/** D3: the count is the number of language files written. */
function liveSentence(effect: LiveEffect, written: number): string | null {
  switch (effect) {
    case 'unchanged':
      return UNCHANGED
    case 'changed':
      return `${written > 0 ? `${plural(written, 'language was', 'languages were')}` : 'Some content was'} already updated for app users. Publish again to finish.`
    case 'unknown':
      return null
    default: {
      const exhaustive: never = effect
      return exhaustive
    }
  }
}

function words(error: PublishError): Pick<FailureView, 'headline' | 'next' | 'since' | 'missing'> {
  const plain = { next: null, since: null, missing: [] }
  switch (error.code) {
    case 'PUBLISH_RUNNING':
      return { ...plain, headline: `A publish by ${error.startedBy ?? 'another editor'} is already running.`, since: error.startedAt, next: 'Wait for it to finish.' }
    case 'PUBLISH_TAKEN_OVER':
      return { ...plain, headline: 'This publish took over 10 minutes and the next publish stopped it.', next: 'Publish again.' }
    case 'MISSING_FILES':
      return { ...plain, headline: error.message, missing: error.missing }
    case 'NOTHING_TO_PUBLISH':
      return { ...plain, headline: error.message }
    case 'V2_INVALID_FILE':
      return {
        ...plain,
        headline: `The generated files did not pass their check${error.revision === null ? '' : ` (revision ${String(error.revision)})`}.`,
        next: 'Ask a developer to look at it.',
      }
    case 'STORAGE_UNAVAILABLE':
      return { ...plain, headline: "The content storage couldn't be reached.", next: 'Try again in a minute.' }
    case 'PUBLISH_INTERRUPTED':
      return { ...plain, headline: 'The server restarted during the publish.', next: 'Publish again in a minute.' }
    case 'PUBLISH_WRITE_FAILED':
      return { ...plain, headline: 'Publish stopped part-way: a file could not be written.', next: 'Try again.' }
    case 'other':
      return { ...plain, headline: error.message }
    case 'no-answer':
      return {
        ...plain,
        headline: "The CMS server didn't answer, so it isn't known whether the publish ran.",
        next: 'Check the live revision before publishing again.',
      }
    case 'unknown':
      return {
        ...plain,
        headline: "The CMS server's answer couldn't be read, so it isn't known whether the publish ran.",
        next: 'Check the live revision before publishing again.',
      }
    default: {
      const exhaustive: never = error
      return exhaustive
    }
  }
}

/** The page's message for a failed publish. */
export function describeFailure(error: PublishError): FailureView {
  const live = liveEffect(error)
  const written = error.code === 'no-answer' || error.code === 'unknown' ? 0 : error.written.length
  const text = words(error)
  // The part-way sentence already asks to publish again.
  return { ...text, next: live === 'changed' ? null : text.next, live, liveText: liveSentence(live, written) }
}

/** "Published revision 4: 2 languages, 3 apps." (AC2). */
export function publishedSummary(revision: Revision): string {
  const s = revision.summary
  const counts = s ? `: ${plural(s.languageCount, 'language', 'languages')}, ${plural(s.appCount, 'app', 'apps')}` : ''
  return `Published revision ${String(revision.number)}${counts}.`
}

/** The languages and apps counts of a revision, e.g. "2 languages, 3 apps"; `null` without a summary. */
export function countsOf(revision: Revision): string | null {
  const s = revision.summary
  return s ? `${plural(s.languageCount, 'language', 'languages')}, ${plural(s.appCount, 'app', 'apps')}` : null
}

/** The sentence a warning adds (AC6), or `null`. */
export function warningNote(warning: RevisionWarning): string | null {
  return warning.code === 'CDN_PURGE_FAILED' ? CDN_NOTE : null
}
