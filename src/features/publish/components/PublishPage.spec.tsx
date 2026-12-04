import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'
import { ApiError, NetworkError } from '@/shared/api'
import type { MockDb } from '@/shared/api/mock/db'
import { defaultSeed } from '@/shared/api/mock/seed'

const liveRegion = () => screen.findByRole('region', { name: 'Live revision' }).then((el) => within(el))

/** The seed with the CDN purge warning stored on its live revision (3). */
function withCdnWarning(seed: MockDb): MockDb {
  const warnings = [{ code: 'CDN_PURGE_FAILED', message: 'The CDN cache could not be cleared: timeout' }]
  seed.revisions.list = seed.revisions.list.map((r) => (r.number === 3 ? { ...r, warnings } : r))
  return seed
}

const running = {
  number: 9,
  startedBy: 'other@curiouslearning.org',
  startedAt: '2026-11-25T11:58:00.000Z',
  releasesAt: '2026-11-25T12:08:00.000Z',
}

describe('PublishPage: see what is live (spec 021, US1)', () => {
  it('shows the live revision number, when and by whom it was published, and its counts (AC1)', async () => {
    renderApp({ url: '/publish', signedInAs: 'user' })
    const live = await liveRegion()
    expect(await live.findByText('Revision 3')).toBeInTheDocument()
    expect(live.getByText(/by editor@curiouslearning\.org/)).toBeInTheDocument()
    expect(live.getByText('2 languages, 3 apps')).toBeInTheDocument()
    expect(live.getByRole('time')).toHaveAttribute('datetime', '2026-09-27T10:00:02.000Z')
  })

  it('says "Nothing published yet" when nothing was ever published (AC1, AC9 never published)', async () => {
    const seed = defaultSeed()
    seed.revisions.list = []
    renderApp({ url: '/publish', signedInAs: 'user', seed })
    const live = await liveRegion()
    expect(await live.findByText('Nothing published yet')).toBeInTheDocument()
    expect(live.queryByText(/^Revision/)).not.toBeInTheDocument()
  })

  it('shows a warning stored on the live revision, and that devices may take a few minutes (AC1, AC6)', async () => {
    const seed = withCdnWarning(defaultSeed())
    renderApp({ url: '/publish', signedInAs: 'user', seed })
    const live = await liveRegion()
    expect(await live.findByText('The CDN cache could not be cleared: timeout')).toBeInTheDocument()
    expect(live.getByText('Devices may take a few minutes to see the change.')).toBeInTheDocument()
  })

  it('says who started a running publish and disables Publish; "Check again" reads the status again (AC4, AC9 running)', async () => {
    const seed = defaultSeed()
    seed.revisions.running = running
    const { controls } = renderApp({ url: '/publish', signedInAs: 'admin', seed })
    const live = await liveRegion()
    expect(await live.findByText(/A publish by other@curiouslearning\.org is running/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publish' })).toHaveAttribute('aria-disabled', 'true')

    // A busy button keeps focus but does nothing (T013).
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    controls.db.revisions.running = null
    await userEvent.click(live.getByRole('button', { name: 'Check again' }))
    await waitFor(() => expect(live.queryByText(/is running/)).not.toBeInTheDocument())
    // The focused "Check again" is gone: focus moves to the card's heading, not to the page body (T013).
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Live revision' })).toHaveFocus())
    expect(screen.getByRole('button', { name: 'Publish' })).not.toHaveAttribute('aria-disabled')
  })

  it('shows the page without the Publish button to a contributor (AC7, AC9 read-only user)', async () => {
    renderApp({ url: '/publish', signedInAs: 'contributor' })
    const live = await liveRegion()
    expect(await live.findByText('Revision 3')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument()
  })

  it.each(['user', 'admin'] as const)('shows the Publish button to an editor (%s)', async (role) => {
    renderApp({ url: '/publish', signedInAs: role })
    await (await liveRegion()).findByText('Revision 3')
    expect(screen.getByRole('button', { name: 'Publish' })).not.toHaveAttribute('aria-disabled')
  })

  it('no longer shows the delivery banner or the CMS/PUBLIC labels (AC8)', async () => {
    renderApp({ url: '/publish', signedInAs: 'admin' })
    await (await liveRegion()).findByText('Revision 3')
    expect(screen.queryByRole('region', { name: 'Delivery status' })).not.toBeInTheDocument()
    expect(screen.queryByText(/PUBLIC/)).not.toBeInTheDocument()
    expect(screen.queryByText(/CMS (reconciliation|bucket)/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Publish to PUBLIC bucket|reconciliation/ })).not.toBeInTheDocument()
  })

  it('says when the status could not be loaded, and loads it on "Try again"', async () => {
    renderApp({ url: '/publish', signedInAs: 'user', beforeRender: (controls) => controls.failNextRevisionsRead('Database unavailable') })
    const live = await liveRegion()
    expect(await live.findByText('Database unavailable')).toBeInTheDocument()
    await userEvent.click(live.getByRole('button', { name: 'Try again' }))
    expect(await live.findByText('Revision 3')).toBeInTheDocument()
  })

  it('opens from the delivery banner on another page', async () => {
    const { router } = renderApp({ url: '/inventory', signedInAs: 'user' })
    // The banner's code loads on demand: wait for the loaded banner, not its loading frame.
    await userEvent.click(await screen.findByRole('link', { name: 'Publish detail' }))
    expect(router.state.location.pathname).toBe('/publish')
    expect(await (await liveRegion()).findByText('Revision 3')).toBeInTheDocument()
  })

  it('has no accessibility violations, with a running publish and a warning', async () => {
    const seed = withCdnWarning(defaultSeed())
    seed.revisions.running = running
    const { container } = renderApp({ url: '/publish', signedInAs: 'admin', seed })
    await (await liveRegion()).findByText(/is running/)
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('PublishPage: publish (spec 021, US2)', () => {
  const publishButton = () => screen.getByRole('button', { name: 'Publish' })
  const confirmDialog = () => screen.findByRole('alertdialog', { name: 'Publish to app users?' }).then((el) => within(el))

  it('asks to confirm first; cancelling publishes nothing (AC2)', async () => {
    const { controls } = renderApp({ url: '/publish', signedInAs: 'user' })
    await (await liveRegion()).findByText('Revision 3')
    const before = controls.db.revisions.list.length
    await userEvent.click(publishButton())
    await userEvent.click((await confirmDialog()).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(controls.db.revisions.list).toHaveLength(before)
    expect(screen.queryByText(/^Published revision/)).not.toBeInTheDocument()
  })

  it('disables the button while publishing, then says the new revision number and counts and shows it as live (AC2, AC9 success)', async () => {
    const { controls } = renderApp({ url: '/publish', signedInAs: 'admin', delayMs: 50 })
    const live = await liveRegion()
    await live.findByText('Revision 3')
    const announcer = screen.getByRole('status', { name: 'Publish result' })
    await userEvent.click(publishButton())
    await userEvent.click((await confirmDialog()).getByRole('button', { name: 'Publish' }))
    const busy = await screen.findByRole('button', { name: 'Publishing…' })
    expect(busy).toHaveAttribute('aria-disabled', 'true')
    // The busy button keeps keyboard focus (T013), so the person hears "Publishing…" and stays in place.
    await waitFor(() => expect(busy).toHaveFocus())

    const result = await screen.findByText(/^Published revision 4/)
    const summary = controls.db.revisions.list.at(-1)?.summary
    if (!summary) throw new Error('the mock records the counts')
    const languages = `${String(summary.languageCount)} language${summary.languageCount === 1 ? '' : 's'}`
    const apps = `${String(summary.appCount)} app${summary.appCount === 1 ? '' : 's'}`
    expect(result).toHaveTextContent(`Published revision 4: ${languages}, ${apps}.`)
    // Announced: the success is written into a status region that was already on the page (T013).
    expect(announcer).toContainElement(result)
    expect(await live.findByText('Revision 4')).toBeInTheDocument()
    // No longer busy. It may then stay disabled with "Nothing to publish" once the preview is read again (spec 025).
    expect(screen.queryByRole('button', { name: 'Publishing…' })).not.toBeInTheDocument()
  })

  it('says devices may take a few minutes when the CDN cache could not be cleared (AC6)', async () => {
    const { controls } = renderApp({ url: '/publish', signedInAs: 'user' })
    await (await liveRegion()).findByText('Revision 3')
    controls.warnNextRevision([{ code: 'CDN_PURGE_FAILED', message: 'The CDN cache could not be cleared: timeout' }])
    await userEvent.click(publishButton())
    await userEvent.click((await confirmDialog()).getByRole('button', { name: 'Publish' }))
    const status = (await screen.findByText(/^Published revision 4/)).closest('[role="status"]')
    if (!(status instanceof HTMLElement)) throw new Error('the success is a status')
    expect(within(status).getByText('The CDN cache could not be cleared: timeout')).toBeInTheDocument()
    expect(within(status).getByText('Devices may take a few minutes to see the change.')).toBeInTheDocument()
  })

  it('keeps a newer publish when a status read from before it answers late (D4, T014)', async () => {
    const { api, controls } = renderApp({ url: '/publish', signedInAs: 'user' })
    const live = await liveRegion()
    await live.findByText('Revision 3')
    let answerStale: (value: Awaited<ReturnType<typeof api.revisions.live>>) => void = () => undefined
    const stale = await api.revisions.live()
    const read = jest.spyOn(api.revisions, 'live').mockImplementationOnce(
      () => new Promise((resolve) => {
        answerStale = resolve
      }),
    )
    // A refused publish starts a status read that stays pending.
    controls.failNextRevision({ status: 422, code: 'NOTHING_TO_PUBLISH', message: 'Nothing to publish.' })
    await userEvent.click(publishButton())
    await userEvent.click((await confirmDialog()).getByRole('button', { name: 'Publish' }))
    await screen.findByRole('alert')
    await waitFor(() => expect(read).toHaveBeenCalledTimes(1))
    // The next publish succeeds while that read is still out.
    await userEvent.click(publishButton())
    await userEvent.click((await confirmDialog()).getByRole('button', { name: 'Publish' }))
    await screen.findByText(/^Published revision 5/)
    expect(await live.findByText('Revision 5')).toBeInTheDocument()
    // The old read answers last: it must not bring revision 3 back.
    await act(async () => answerStale(stale))
    expect(live.getByText('Revision 5')).toBeInTheDocument()
    expect(live.queryByText('Revision 3')).not.toBeInTheDocument()
  })

  it('has no accessibility violations with the confirmation open, and after a success', async () => {
    const { container } = renderApp({ url: '/publish', signedInAs: 'user' })
    await (await liveRegion()).findByText('Revision 3')
    await userEvent.click(publishButton())
    await confirmDialog()
    expect(await axe(document.body)).toHaveNoViolations()
    await userEvent.click((await confirmDialog()).getByRole('button', { name: 'Publish' }))
    await screen.findByText(/^Published revision 4/)
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('PublishPage: understand a failed publish (spec 021, US3)', () => {
  const UNCHANGED = 'The live content did not change.'

  /** Opens the page as an editor, lets `prepare` set up the refusal, publishes and confirms; returns the alert. */
  async function publishAndFail(prepare: (r: ReturnType<typeof renderApp>) => void) {
    const rendered = renderApp({ url: '/publish', signedInAs: 'user' })
    await (await liveRegion()).findByText('Revision 3')
    prepare(rendered)
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }))
    const dialog = within(await screen.findByRole('alertdialog', { name: 'Publish to app users?' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Publish' }))
    return { ...rendered, alert: within(await screen.findByRole('alert')) }
  }

  it('lists the missing files with their apps and says the live content did not change (AC3, AC9 failure with missing files)', async () => {
    const message = '2 files are missing. Re-upload the pack in the Library.'
    const { alert } = await publishAndFail(({ controls }) =>
      controls.failNextRevision({
        status: 422,
        code: 'MISSING_FILES',
        message,
        details: {
          missing: [
            { path: 'static/packs/p1/manifest.json', kind: 'lang-pack', langCode: 'es', appId: 'ftm::es', engine: 'ftm', packId: 'p1' },
            { path: 'static/icons/ftm-es.png', kind: 'icon', langCode: 'es', appId: 'ftm::es', engine: 'ftm', packId: null },
          ],
        },
      }),
    )
    expect(alert.getByText(message)).toBeInTheDocument()
    const files = within(alert.getByRole('list', { name: 'Missing files' })).getAllByRole('listitem')
    expect(files).toHaveLength(2)
    expect(files[0]).toHaveTextContent('static/packs/p1/manifest.json (app ftm::es, language es)')
    expect(files[1]).toHaveTextContent('static/icons/ftm-es.png (app ftm::es, language es)')
    expect(alert.getByText(UNCHANGED)).toBeInTheDocument()
  })

  it('lists a shared pack once per app that misses it, each row its own (T015)', async () => {
    const errors = jest.spyOn(console, 'error')
    const shared = { path: 'static/packs/engine-ftm/manifest.json', kind: 'engine-pack', langCode: null, engine: 'ftm', packId: 'engine-ftm' }
    const { alert } = await publishAndFail(({ controls }) =>
      controls.failNextRevision({
        status: 422,
        code: 'MISSING_FILES',
        message: 'Files are missing.',
        details: { missing: [{ ...shared, appId: 'ftm::en' }, { ...shared, appId: 'ftm::sw' }] },
      }),
    )
    const files = within(alert.getByRole('list', { name: 'Missing files' })).getAllByRole('listitem')
    expect(files.map((f) => f.textContent)).toEqual([
      'static/packs/engine-ftm/manifest.json (app ftm::en)',
      'static/packs/engine-ftm/manifest.json (app ftm::sw)',
    ])
    expect(errors.mock.calls.flat().join(' ')).not.toMatch(/same key/)
    errors.mockRestore()
  })

  it('says who started the publish that is running, and then shows it as running (AC4)', async () => {
    const running = { number: 9, startedBy: 'other@curiouslearning.org', startedAt: '2026-11-25T11:58:00.000Z', releasesAt: '2026-11-25T12:08:00.000Z' }
    const { alert } = await publishAndFail(({ controls }) => {
      controls.db.revisions.running = running
    })
    expect(alert.getByText(/A publish by other@curiouslearning\.org is already running\./)).toBeInTheDocument()
    expect(alert.getByRole('time')).toHaveAttribute('datetime', running.startedAt)
    expect(alert.getByText(UNCHANGED)).toBeInTheDocument()
    expect(await (await liveRegion()).findByText(/A publish by other@curiouslearning\.org is running/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publish' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('says there is nothing to publish (AC5, AC9 nothing to publish)', async () => {
    const { alert } = await publishAndFail(({ controls }) => {
      for (const language of controls.db.languages) language.status = 'draft'
    })
    expect(alert.getByText(/^Nothing to publish: make at least one language Active/)).toBeInTheDocument()
    expect(alert.getByText(UNCHANGED)).toBeInTheDocument()
  })

  it('says some languages were already updated and asks to publish again when it stopped part-way (AC3 amendment)', async () => {
    const { alert } = await publishAndFail(({ controls }) =>
      controls.failNextRevision({
        status: 503,
        code: 'PUBLISH_WRITE_FAILED',
        message: 'Publish stopped part-way: 1 language(s) were already updated for app users. Publish again to finish.',
        details: { failedPath: 'static/v2/languages/es.json', written: ['static/v2/languages/en.json'], liveChanged: true },
      }),
    )
    expect(alert.getByText('1 language was already updated for app users. Publish again to finish.')).toBeInTheDocument()
    expect(screen.queryByText(UNCHANGED)).not.toBeInTheDocument()
  })

  it('asks to try again when the server restarted, and says the live content did not change', async () => {
    const { alert } = await publishAndFail(({ controls }) =>
      controls.failNextRevision({
        status: 503,
        code: 'PUBLISH_INTERRUPTED',
        message: 'The server is restarting. Publish again in a minute.',
        details: { written: [], liveChanged: false },
      }),
    )
    expect(alert.getByText('The server restarted during the publish.')).toBeInTheDocument()
    expect(alert.getByText('Publish again in a minute.')).toBeInTheDocument()
    expect(alert.getByText(UNCHANGED)).toBeInTheDocument()
  })

  it("shows the server's message for another refusal, such as a role the API refuses (403)", async () => {
    const { alert } = await publishAndFail(({ controls }) =>
      controls.failNextRevision({ status: 403, code: 'FORBIDDEN', message: 'This action requires a signed-in session' }),
    )
    expect(alert.getByText('This action requires a signed-in session')).toBeInTheDocument()
    expect(alert.getByText(UNCHANGED)).toBeInTheDocument()
  })

  it('says the outcome is unknown when the request got no answer, and reads the status again (D2)', async () => {
    let reads = 0
    const { alert } = await publishAndFail(({ api }) => {
      const live = api.revisions.live.bind(api.revisions)
      jest.spyOn(api.revisions, 'live').mockImplementation(() => {
        reads += 1
        return live()
      })
      jest.spyOn(api.revisions, 'publish').mockRejectedValueOnce(new NetworkError())
    })
    expect(alert.getByText("The CMS server didn't answer, so it isn't known whether the publish ran.")).toBeInTheDocument()
    expect(alert.getByText('Check the live revision before publishing again.')).toBeInTheDocument()
    expect(screen.queryByText(UNCHANGED)).not.toBeInTheDocument()
    await waitFor(() => expect(reads).toBe(1))
  })

  it('says the outcome is unknown for a gateway timeout, not that the live content did not change (D2, T012)', async () => {
    const { alert } = await publishAndFail(({ api }) => {
      jest.spyOn(api.revisions, 'publish').mockRejectedValueOnce(new ApiError('HTTP 504', 504))
    })
    expect(alert.getByText("The CMS server's answer couldn't be read, so it isn't known whether the publish ran.")).toBeInTheDocument()
    expect(screen.queryByText(UNCHANGED)).not.toBeInTheDocument()
  })

  it.each([
    ['V2_INVALID_FILE', 422, { file: 'static/v2/index.json', issues: [] }, 'The generated files did not pass their check (revision 4).', 'Ask a developer to look at it.'],
    ['STORAGE_UNAVAILABLE', 503, {}, "The content storage couldn't be reached.", 'Try again in a minute.'],
    ['PUBLISH_WRITE_FAILED', 503, { failedPath: 'static/v2/languages/en.json', written: [], liveChanged: false }, 'Publish stopped part-way: a file could not be written.', 'Try again.'],
    ['PUBLISH_TAKEN_OVER', 409, { written: [], indexWritten: false }, 'This publish took over 10 minutes and the next publish stopped it.', 'Publish again.'],
  ] as const)('shows %s in plain words, what to do, and that the live content did not change (US3, T017)', async (code, status, details, headline, next) => {
    const { alert } = await publishAndFail(({ controls }) => controls.failNextRevision({ status, code, message: 'Server words', details }))
    expect(alert.getByText(headline)).toBeInTheDocument()
    expect(alert.getByText(next)).toBeInTheDocument()
    expect(alert.getByText(UNCHANGED)).toBeInTheDocument()
  })

  it('says how many languages a taken-over publish already updated, without "did not change" (D1, T017)', async () => {
    const { alert } = await publishAndFail(({ controls }) =>
      controls.failNextRevision({
        status: 409,
        code: 'PUBLISH_TAKEN_OVER',
        message: 'Server words',
        details: { written: ['static/v2/languages/en.json', 'static/v2/languages/sw.json'], indexWritten: false },
      }),
    )
    expect(alert.getByText('2 languages were already updated for app users. Publish again to finish.')).toBeInTheDocument()
    expect(screen.queryByText(UNCHANGED)).not.toBeInTheDocument()
  })

  it('reads the live status again after any refusal (D4, T017)', async () => {
    let reads = 0
    await publishAndFail(({ api, controls }) => {
      const live = api.revisions.live.bind(api.revisions)
      jest.spyOn(api.revisions, 'live').mockImplementation(() => {
        reads += 1
        return live()
      })
      controls.failNextRevision({ status: 422, code: 'NOTHING_TO_PUBLISH', message: 'Nothing to publish.' })
    })
    await waitFor(() => expect(reads).toBe(1))
  })

  it('has no accessibility violations with a failure shown', async () => {
    const { container } = await publishAndFail(({ controls }) =>
      controls.failNextRevision({ status: 422, code: 'MISSING_FILES', message: 'Files are missing.', details: { missing: [{ path: 'a.json', kind: 'icon' }] } }),
    )
    expect(await axe(container)).toHaveNoViolations()
  })
})
