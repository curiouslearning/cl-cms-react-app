import type { Revision, RevisionListItem } from '@/shared/api'
import type { RollbackError } from '@/shared/api/revisionErrors'

import { UNCHANGED } from './publishOutcome'
import { changedMeanwhile, describeRollbackFailure, laterAttempt, laterAttemptHint, laterAttemptReason, missingApps, rollbackDescription, rolledBackSummary } from './rollbackOutcome'

const answered = { message: 'The server says no', revision: 7, written: [], liveChanged: false }
const file = (path: string, appId: string | null, langCode: string | null) => ({ path, kind: 'lang-pack', langCode, appId, engine: 'ftm', packId: 'p1' })

describe('rolledBackSummary (spec 025, I10)', () => {
  const revision: Revision = {
    number: 4,
    state: 'published',
    startedBy: 'editor@curiouslearning.org',
    startedAt: '2026-11-20T09:30:00.000Z',
    finishedAt: '2026-11-20T09:30:02.000Z',
    summary: { languageCount: 1, appCount: 2 },
    warnings: [],
    rollbackOf: 1,
  }

  it('names the target, the new revision and its counts', () => {
    expect(rolledBackSummary(revision)).toBe('Rolled back to revision 1 as revision 4: 1 language, 2 apps.')
    expect(rolledBackSummary({ ...revision, summary: null })).toBe('Rolled back to revision 1 as revision 4.')
  })
})

describe('a rollback to the live revision (Git Issue 182)', () => {
  const revision = (number: number, state: RevisionListItem['state']): RevisionListItem => ({
    number,
    state,
    startedBy: 'editor@curiouslearning.org',
    startedAt: '2026-11-20T09:30:00.000Z',
    finishedAt: null,
    summary: state === 'published' ? { languageCount: 2, appCount: 3 } : null,
    warnings: [],
    rollbackOf: null,
    error: null,
  })

  it('finds the newest attempt after the live revision, whatever its state', () => {
    const failed = revision(5, 'failed')
    const running = revision(4, 'running')
    expect(laterAttempt([failed, revision(4, 'failed'), revision(3, 'published')], 3)).toBe(failed)
    expect(laterAttempt([running, revision(3, 'published')], 3)).toBe(running)
  })

  it('finds none when the live revision is the newest, when nothing is live or when the history is empty', () => {
    expect(laterAttempt([revision(3, 'published'), revision(2, 'failed')], 3)).toBeNull()
    expect(laterAttempt([revision(1, 'failed')], null)).toBeNull()
    expect(laterAttempt([], 3)).toBeNull()
  })

  it('finds none when the newest revision is published: that one is live, whatever was read before (review, WEB-2)', () => {
    expect(laterAttempt([revision(5, 'published'), revision(4, 'failed'), revision(3, 'published')], 3)).toBeNull()
  })

  it('says why next to the button, naming the attempt', () => {
    expect(laterAttemptReason(revision(4, 'failed'), null)).toBe(
      "Revision 4 was attempted after this one and may have left other files live. Roll back to put this revision's files back.",
    )
  })

  it('says only that the attempt is running while it is, as nothing can be rolled back then (review, WEB-3)', () => {
    expect(laterAttemptReason(revision(4, 'running'), 4)).toBe('Revision 4 is still running.')
  })

  it('does not call an attempt running that the live status no longer names (second review, M2)', () => {
    expect(laterAttemptReason(revision(4, 'running'), null)).toMatch(/^Revision 4 was attempted after this one/)
    expect(laterAttemptHint(revision(4, 'running'), 3, null)).toMatch(/^Revision 4 was attempted after this one/)
  })

  it('says what changed since the page was read, and nothing when nothing did (review, WEB-1)', () => {
    const seen = { live: 3, newest: 4 }
    expect(changedMeanwhile(seen, { live: 3, newest: 4 })).toBeNull()
    expect(changedMeanwhile(seen, { live: 5, newest: 5 })?.headline).toBe(
      'The live content changed meanwhile: revision 5 is live now. Nothing was rolled back.',
    )
    expect(changedMeanwhile(seen, { live: 3, newest: 5 })?.headline).toBe('Revision 5 was started meanwhile. Nothing was rolled back.')
  })

  it('says why in the confirmation for the live revision only', () => {
    const plain = 'App users get revision 3 again (2 languages, 3 apps), as a new revision. The CMS content does not change.'
    expect(rollbackDescription(revision(3, 'published'), null)).toBe(plain)
    expect(rollbackDescription(revision(3, 'published'), revision(4, 'failed'))).toBe(
      `Revision 4 was attempted after revision 3 and may have left other files live. ${plain}`,
    )
  })
})

describe('missingApps (spec 025, AC6, I8)', () => {
  it('groups the missing files by app and language, keeping a file without an app on its own', () => {
    const files = [file('a/1', 'ftm::es', 'es'), file('a/2', 'ftm::es', 'es'), file('b/1', 'cr::es', 'es'), file('c/1', null, null)]
    expect(missingApps(files)).toEqual([
      { appId: 'ftm::es', langCode: 'es', files: ['a/1', 'a/2'] },
      { appId: 'cr::es', langCode: 'es', files: ['b/1'] },
      { appId: null, langCode: null, files: ['c/1'] },
    ])
  })
})

describe('describeRollbackFailure (spec 025, AC6, I9)', () => {
  const view = (error: RollbackError) => describeRollbackFailure(error, 2)

  it('lists the missing apps of a MISSING_FILES and says the live content did not change (AC6)', () => {
    const v = view({ ...answered, code: 'MISSING_FILES', missing: [file('a/1', 'ftm::es', 'es')] })
    expect(v.headline).toBe("Revision 2 can't be put back: files it needs are missing.")
    expect(v.missingApps).toEqual([{ appId: 'ftm::es', langCode: 'es', files: ['a/1'] }])
    expect(v.liveText).toBe(UNCHANGED)
  })

  it('sends a MISSING_FILES to the Upload content page, not the Library (spec 077, US4)', () => {
    const v = view({ ...answered, code: 'MISSING_FILES', missing: [file('a/1', 'ftm::es', 'es')] })
    expect(v.next).toBe('Upload the missing packs again on the Upload content page, or roll back to another revision.')
  })

  it.each<[RollbackError, string]>([
    [{ code: 'ROLLBACK_TARGET_NOT_PUBLISHED', message: 'x', number: 2, state: 'failed' }, "Revision 2 can't be put back: it was never published."],
    [{ code: 'ROLLBACK_TARGET_LIVE', message: 'x', number: 2 }, 'Revision 2 is already live.'],
    [{ code: 'NOT_FOUND', message: 'x' }, 'Revision 2 was not found.'],
    [{ ...answered, code: 'PUBLISH_RUNNING', startedBy: 'other@curiouslearning.org', startedAt: null }, 'A publish by other@curiouslearning.org is already running.'],
    [{ code: 'ROLLBACK_TARGET_NOT_PUBLISHED', message: 'x', number: 2, state: 'running' }, 'Revision 2 is still running.'],
    [{ ...answered, code: 'V2_INVALID_FILE' }, "Revision 2's files no longer pass their check (the attempt was recorded as revision 7)."],
    [{ ...answered, code: 'STORAGE_UNAVAILABLE' }, "The content storage couldn't be reached."],
    [{ ...answered, code: 'PUBLISH_INTERRUPTED' }, 'The server restarted during the rollback.'],
  ])('says %j plainly, and that the live content did not change', (error, headline) => {
    const v = view(error)
    expect(v.headline).toBe(headline)
    expect(v.liveText).toBe(UNCHANGED)
  })

  it('says how many languages app users already got when a rollback stopped part-way, and to roll back again', () => {
    const v = view({ ...answered, code: 'PUBLISH_WRITE_FAILED', written: ['static/v2/languages/en.json'], liveChanged: true })
    expect(v.headline).toBe('Rollback stopped part-way: a file could not be written.')
    expect(v.live).toBe('changed')
    expect(v.liveText).toBe('1 language was already updated for app users. Roll back again to finish.')
    expect(v.next).toBeNull()
  })

  it('says a taken-over rollback with writes changed the live content', () => {
    const v = view({ ...answered, code: 'PUBLISH_TAKEN_OVER', written: ['a', 'b'], indexWritten: false })
    expect(v.headline).toBe('This rollback took over 10 minutes and the next publish stopped it.')
    expect(v.liveText).toBe('2 languages were already updated for app users. Roll back again to finish.')
  })

  it('says the outcome is unknown when no answer came', () => {
    const v = view({ code: 'no-answer', message: "Can't reach the CMS server." })
    expect(v.headline).toBe("The CMS server didn't answer, so it isn't known whether the rollback ran.")
    expect(v.next).toBe('Check the live revision before trying again.')
    expect(v.liveText).toBeNull()
  })

  it("shows another refusal's own message", () => {
    expect(view({ ...answered, code: 'other', status: 403 }).headline).toBe('The server says no')
  })
})
