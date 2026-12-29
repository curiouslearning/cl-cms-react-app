import type { MissingFile, Revision, RevisionListItem } from '@/shared/api'
import type { RollbackError } from '@/shared/api/revisionErrors'

import { countsOf, describeFailure, UNCHANGED, type FailureView } from './publishOutcome'

/**
 * A rollback's outcome in plain words (spec 025, AC6, I8 to I10). Pure: the page renders what this returns. The
 * live-content rule is spec 021's (`describeFailure`): "did not change" only when nothing was written.
 */

/** The files a refused rollback misses for one app (AC6); `appId` and `langCode` are null when the API didn't say. */
export interface MissingApp {
  readonly appId: string | null
  readonly langCode: string | null
  readonly files: readonly string[]
}

export interface RollbackFailureView extends FailureView {
  /** The apps whose files are missing (`MISSING_FILES`), in the order the API listed them. */
  readonly missingApps: readonly MissingApp[]
}

const plural = (count: number, one: string, many: string) => `${String(count)} ${count === 1 ? one : many}`

/** Groups missing files by (app, language); a file without an app is listed on its own (I8). */
export function missingApps(files: readonly MissingFile[]): MissingApp[] {
  const groups: { appId: string | null; langCode: string | null; files: string[] }[] = []
  for (const file of files) {
    const group =
      file.appId === null ? undefined : groups.find((g) => g.appId === file.appId && g.langCode === file.langCode)
    if (group) group.files.push(file.path)
    else groups.push({ appId: file.appId, langCode: file.langCode, files: [file.path] })
  }
  return groups
}

/** "Rolled back to revision 1 as revision 4: 1 language, 2 apps." (I10). */
export function rolledBackSummary(revision: Revision): string {
  const counts = countsOf(revision)
  const target = revision.rollbackOf === null ? '' : ` to revision ${String(revision.rollbackOf)}`
  return `Rolled back${target} as revision ${String(revision.number)}${counts ? `: ${counts}` : ''}.`
}

/**
 * The newest attempt made after the live revision, or null (Git Issue 182). Such an attempt, whatever its state, may
 * have left other files live, so the live revision can be rolled back to. `newestFirst` starts with the newest revision;
 * when that one is published it is live itself, and `liveNumber` is out of date.
 */
export function laterAttempt(newestFirst: readonly RevisionListItem[], liveNumber: number | null): RevisionListItem | null {
  const newest = newestFirst[0]
  if (newest === undefined || newest.state === 'published' || liveNumber === null) return null
  return newest.number > liveNumber ? newest : null
}

/**
 * Why the live revision has "Roll back to this", shown with the button; while the attempt runs, why it waits. `running`
 * is the number the live status names: past the API's 10-minute limit it names none, though the row still says running.
 */
export function laterAttemptReason(attempt: RevisionListItem, running: number | null): string {
  const n = String(attempt.number)
  if (attempt.number === running) return `Revision ${n} is still running.`
  return `Revision ${n} was attempted after this one and may have left other files live. Roll back to put this revision's files back.`
}

/** The same in the "Live revision" card, while the live revision's own row is further down the history than is loaded. */
export function laterAttemptHint(attempt: RevisionListItem, liveNumber: number, running: number | null): string {
  if (attempt.number === running) return laterAttemptReason(attempt, running)
  return `Revision ${String(attempt.number)} was attempted after this one and may have left other files live. To roll back to revision ${String(liveNumber)}, use "Show more revisions" in the history until it shows.`
}

/** What the confirmation says; `attempt` is the later attempt when the target is the live revision, else null. */
export function rollbackDescription(target: RevisionListItem, attempt: RevisionListItem | null): string {
  const n = String(target.number)
  const counts = countsOf(target)
  const why = attempt === null ? '' : `Revision ${String(attempt.number)} was attempted after revision ${n} and may have left other files live. `
  return `${why}App users get revision ${n} again${counts ? ` (${counts})` : ''}, as a new revision. The CMS content does not change.`
}

/** What a rollback is decided on: the live revision's number and the newest attempt's (Git Issue 182). */
export interface RevisionNumbers {
  readonly live: number | null
  readonly newest: number | null
}

const NOT_ASKED = { since: null, missing: [], missingApps: [], live: 'unknown', liveText: null } as const

/** Why the page doesn't ask to confirm: something was published or attempted since it was read. Null when nothing was. */
export function changedMeanwhile(seen: RevisionNumbers, now: RevisionNumbers): RollbackFailureView | null {
  if (seen.live === now.live && seen.newest === now.newest) return null
  const what =
    seen.live === now.live
      ? `Revision ${String(now.newest)} was started meanwhile.`
      : `The live content changed meanwhile: revision ${String(now.live)} is live now.`
  return { ...NOT_ASKED, headline: `${what} Nothing was rolled back.`, next: 'Check the live revision and the history, then choose again.' }
}

/** The page couldn't read what is live before asking to confirm. */
export function notChecked(message: string): RollbackFailureView {
  return { ...NOT_ASKED, headline: "What is live now couldn't be read, so nothing was rolled back.", next: message }
}

type Words = Pick<FailureView, 'headline' | 'next'>

function words(error: RollbackError, target: string): Words {
  switch (error.code) {
    case 'ROLLBACK_TARGET_NOT_PUBLISHED':
      // The target failed, or is a publish still running (T015).
      return error.state === 'running'
        ? { headline: `Revision ${target} is still running.`, next: 'Wait for it to finish, then try again.' }
        : { headline: `Revision ${target} can't be put back: it was never published.`, next: 'Choose a published revision.' }
    case 'ROLLBACK_TARGET_LIVE':
      return { headline: `Revision ${target} is already live.`, next: null }
    case 'NOT_FOUND':
      return { headline: `Revision ${target} was not found.`, next: null }
    case 'MISSING_FILES':
      return { headline: `Revision ${target} can't be put back: files it needs are missing.`, next: 'Upload the missing packs again on the Upload content page, or roll back to another revision.' }
    case 'PUBLISH_TAKEN_OVER':
      return { headline: 'This rollback took over 10 minutes and the next publish stopped it.', next: 'Roll back again.' }
    case 'V2_INVALID_FILE':
      return {
        headline: `Revision ${target}'s files no longer pass their check${error.revision === null ? '' : ` (the attempt was recorded as revision ${String(error.revision)})`}.`,
        next: 'Ask a developer to look at it.',
      }
    case 'PUBLISH_INTERRUPTED':
      return { headline: 'The server restarted during the rollback.', next: 'Roll back again in a minute.' }
    case 'PUBLISH_WRITE_FAILED':
      return { headline: 'Rollback stopped part-way: a file could not be written.', next: 'Try again.' }
    case 'no-answer':
      return { headline: "The CMS server didn't answer, so it isn't known whether the rollback ran.", next: 'Check the live revision before trying again.' }
    case 'unknown':
      return { headline: "The CMS server's answer couldn't be read, so it isn't known whether the rollback ran.", next: 'Check the live revision before trying again.' }
    case 'PUBLISH_RUNNING':
    case 'STORAGE_UNAVAILABLE':
    case 'NOTHING_TO_PUBLISH':
    case 'other': {
      // Spec 021's words fit a rollback as they are.
      const { headline, next } = describeFailure(error)
      return { headline, next }
    }
    default: {
      const exhaustive: never = error
      return exhaustive
    }
  }
}

/** The page's message for a refused rollback to revision `target`. */
export function describeRollbackFailure(error: RollbackError, target: number): RollbackFailureView {
  const text = words(error, String(target))
  const plain = { since: null, missing: [], missingApps: [] }
  if (error.code === 'ROLLBACK_TARGET_NOT_PUBLISHED' || error.code === 'ROLLBACK_TARGET_LIVE' || error.code === 'NOT_FOUND') {
    // Refused before the slot was taken: nothing was written (the API's spec 036 I9).
    return { ...plain, ...text, live: 'unchanged', liveText: UNCHANGED }
  }
  const base = describeFailure(error)
  const missing = error.code === 'MISSING_FILES' ? missingApps(error.missing) : []
  if (base.live !== 'changed') return { ...base, ...text, missing: [], missingApps: missing }
  const written = error.code === 'no-answer' || error.code === 'unknown' ? 0 : error.written.length
  const liveText = `${written > 0 ? plural(written, 'language was', 'languages were') : 'Some content was'} already updated for app users. Roll back again to finish.`
  return { ...base, ...text, next: null, missing: [], missingApps: missing, liveText }
}
