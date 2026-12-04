import type { Revision } from '@/shared/api'
import type { PublishError } from '@/shared/api/revisionErrors'

import { CDN_NOTE, describeFailure, publishedSummary, UNCHANGED, warningNote } from './publishOutcome'

const base = { message: 'The server says no', revision: 4, written: [] as string[], liveChanged: false }
const file = { path: 'static/packs/p1/manifest.json', kind: 'lang-pack', langCode: 'es', appId: 'ftm::es', engine: 'ftm', packId: 'p1' }

describe('describeFailure (spec 021, AC3 as amended)', () => {
  it('says the live content did not change for a plain refusal, with the server message', () => {
    const view = describeFailure({ ...base, code: 'other', status: 403 })
    expect(view).toMatchObject({ headline: 'The server says no', live: 'unchanged', liveText: UNCHANGED })
    expect(UNCHANGED).toBe('The live content did not change.')
  })

  it('names who started a running publish and since when (PUBLISH_RUNNING)', () => {
    const error: PublishError = { ...base, code: 'PUBLISH_RUNNING', startedBy: 'other@curiouslearning.org', startedAt: '2026-11-20T10:00:00.000Z' }
    expect(describeFailure(error)).toMatchObject({
      headline: 'A publish by other@curiouslearning.org is already running.',
      since: '2026-11-20T10:00:00.000Z',
      live: 'unchanged',
    })
    expect(describeFailure({ ...error, startedBy: null, startedAt: null }).headline).toBe('A publish by another editor is already running.')
  })

  it('keeps the missing files and the server message (MISSING_FILES)', () => {
    const message = 'Files are missing. Re-upload the pack in the Library.'
    expect(describeFailure({ ...base, message, code: 'MISSING_FILES', missing: [file] })).toMatchObject({
      headline: message,
      missing: [file],
      live: 'unchanged',
      liveText: UNCHANGED,
    })
  })

  it('says there is nothing to publish (NOTHING_TO_PUBLISH)', () => {
    const message = 'Nothing to publish: make at least one language Active and give it an app whose packs are ready.'
    expect(describeFailure({ ...base, message, code: 'NOTHING_TO_PUBLISH' })).toMatchObject({ headline: message, live: 'unchanged' })
  })

  it('says some languages were updated and asks to publish again when liveChanged is true (PUBLISH_WRITE_FAILED)', () => {
    const view = describeFailure({ ...base, code: 'PUBLISH_WRITE_FAILED', written: ['static/v2/languages/en.json'], liveChanged: true })
    expect(view.live).toBe('changed')
    expect(view.liveText).toBe('1 language was already updated for app users. Publish again to finish.')
    expect(view.liveText).not.toContain('did not change')
    const two = describeFailure({ ...base, code: 'PUBLISH_WRITE_FAILED', written: ['a', 'b'], liveChanged: true })
    expect(two.liveText).toBe('2 languages were already updated for app users. Publish again to finish.')
  })

  it('asks to try again for a write failure that changed nothing, storage and a restart', () => {
    for (const code of ['PUBLISH_WRITE_FAILED', 'STORAGE_UNAVAILABLE', 'PUBLISH_INTERRUPTED'] as const) {
      const view = describeFailure({ ...base, code })
      expect(view).toMatchObject({ live: 'unchanged', liveText: UNCHANGED })
      expect(view.next).toMatch(/again/)
    }
  })

  it('shows a generic message with the revision for V2_INVALID_FILE', () => {
    const view = describeFailure({ ...base, code: 'V2_INVALID_FILE', revision: 6 })
    expect(view.headline).toBe('The generated files did not pass their check (revision 6).')
    expect(view.next).toBe('Ask a developer to look at it.')
    expect(view.live).toBe('unchanged')
  })

  it('treats a taken-over publish that wrote files as changed, and one that wrote nothing as unchanged', () => {
    const written = describeFailure({ ...base, code: 'PUBLISH_TAKEN_OVER', written: ['a'], indexWritten: false })
    expect(written).toMatchObject({ live: 'changed', liveText: '1 language was already updated for app users. Publish again to finish.' })
    const index = describeFailure({ ...base, code: 'PUBLISH_TAKEN_OVER', written: [], indexWritten: true })
    expect(index).toMatchObject({ live: 'changed', liveText: 'Some content was already updated for app users. Publish again to finish.' })
    expect(describeFailure({ ...base, code: 'PUBLISH_TAKEN_OVER', written: [], indexWritten: false })).toMatchObject({ live: 'unchanged' })
  })

  it('treats liveChanged on any other code as changed', () => {
    expect(describeFailure({ ...base, code: 'other', status: 500, written: ['a'], liveChanged: true }).live).toBe('changed')
  })

  it('says the outcome is unknown when the answer could not be read or came from outside the API (T012)', () => {
    const view = describeFailure({ code: 'unknown', message: 'HTTP 504', status: 504 })
    expect(view).toMatchObject({ live: 'unknown', liveText: null })
    expect(view.headline).toBe("The CMS server's answer couldn't be read, so it isn't known whether the publish ran.")
    expect(view.next).toBe('Check the live revision before publishing again.')
  })

  it('says the outcome is unknown when the request got no answer', () => {
    const view = describeFailure({ code: 'no-answer', message: "Can't reach the CMS server." })
    expect(view).toMatchObject({ live: 'unknown', liveText: null })
    expect(view.headline).toBe("The CMS server didn't answer, so it isn't known whether the publish ran.")
    expect(view.next).toBe('Check the live revision before publishing again.')
  })
})

describe('publishedSummary and warningNote (AC2, AC6)', () => {
  const revision: Revision = {
    number: 4,
    state: 'published',
    startedBy: 'editor@curiouslearning.org',
    startedAt: '2026-11-20T09:30:00.000Z',
    finishedAt: '2026-11-20T09:30:02.000Z',
    summary: { languageCount: 2, appCount: 3 },
    warnings: [],
    rollbackOf: null,
  }

  it('says the new revision number and its counts', () => {
    expect(publishedSummary(revision)).toBe('Published revision 4: 2 languages, 3 apps.')
    expect(publishedSummary({ ...revision, summary: { languageCount: 1, appCount: 1 } })).toBe('Published revision 4: 1 language, 1 app.')
    expect(publishedSummary({ ...revision, summary: null })).toBe('Published revision 4.')
  })

  it('adds the few-minutes note for the CDN purge warning only', () => {
    expect(warningNote({ code: 'CDN_PURGE_FAILED', message: 'The CDN cache could not be cleared: timeout' })).toBe(CDN_NOTE)
    expect(CDN_NOTE).toBe('Devices may take a few minutes to see the change.')
    expect(warningNote({ code: 'SOMETHING_ELSE', message: 'x' })).toBeNull()
  })
})
