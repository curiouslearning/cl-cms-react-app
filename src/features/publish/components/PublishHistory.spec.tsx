import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'
import type { CmsApi, RevisionPreview } from '@/shared/api'
import type { MockDb } from '@/shared/api/mock/db'
import { defaultSeed } from '@/shared/api/mock/seed'

/** Page tests for spec 025 (CLT-222): preview, rollback banner, history and rollback. Spec 021's stay in PublishPage.spec. */

const region = (name: string) => screen.findByRole('region', { name }).then((el) => within(el))
const publishButton = () => screen.getByRole('button', { name: 'Publish' })
const confirmDialog = (name: string) => screen.findByRole('alertdialog', { name }).then((el) => within(el))

const richPreview: RevisionPreview = {
  comparedTo: { number: 3, rollbackOf: null },
  summary: { languageCount: 2, appCount: 5 },
  anythingToPublish: true,
  changes: [
    {
      langCode: 'en',
      change: 'dropped',
      reason: 'not-active',
      fields: [],
      order: null,
      apps: [{ appId: 'ftm::en', title: 'Feed the Monster', change: 'dropped', titleChange: null, packs: [], fields: [] }],
    },
    {
      langCode: 'es',
      change: 'changed',
      reason: null,
      fields: ['name'],
      order: { from: ['a::es', 'b::es'], to: ['b::es', 'a::es'] },
      apps: [
        {
          appId: 'ftm::es',
          title: 'Alimenta',
          change: 'changed',
          titleChange: { from: 'FTM', to: 'Alimenta' },
          packs: [{ kind: 'lang', from: { id: 'p1', version: 2 }, to: { id: 'p2', version: 3 } }],
          fields: ['url'],
        },
      ],
    },
  ],
  problems: [{ langCode: 'es', appId: 'cr::es', problem: { code: 'pack-not-ready', pack: { id: 'p3', kind: 'lang', version: 1 } } }],
}

const nothing: RevisionPreview = { comparedTo: { number: 3, rollbackOf: null }, summary: { languageCount: 2, appCount: 3 }, anythingToPublish: false, changes: [], problems: [] }

describe('PublishPage: preview (spec 025, US1)', () => {
  it('lists the changes by language, then the problems (AC1, AC8 preview with changes)', async () => {
    renderApp({ url: '/publish', signedInAs: 'contributor', beforeRender: (c) => c.setPreview(richPreview) })
    const preview = await region('Preview')
    expect(await preview.findByText('Compared with the live revision 3.')).toBeInTheDocument()
    const changes = within(preview.getByRole('list', { name: 'Changes by language' }))
    const [en, es] = changes.getAllByRole('listitem').filter((li) => li.parentElement?.getAttribute('aria-label') === 'Changes by language')
    if (!en || !es) throw new Error('two languages')
    expect(en).toHaveTextContent('en: Dropped: no longer Active')
    expect(en).toHaveTextContent('Feed the Monster (ftm::en): Dropped')
    expect(es).toHaveTextContent('es: Changed: name')
    expect(es).toHaveTextContent('Alimenta (ftm::es): Changed')
    expect(es).toHaveTextContent('Title: FTM → Alimenta')
    expect(es).toHaveTextContent('Language pack: p1 v2 → p2 v3')
    expect(es).toHaveTextContent('Also changed: URL')
    expect(es).toHaveTextContent('New app order: b::es, a::es')
    const problems = within(preview.getByRole('list', { name: 'Problems' }))
    expect(problems.getByRole('listitem')).toHaveTextContent('es · cr::es: Its language pack p3 v1 is not ready.')
  })

  it('previews the mock data against the live revision: an added language and added apps', async () => {
    renderApp({ url: '/publish', signedInAs: 'user' })
    const preview = await region('Preview')
    const changes = within(await preview.findByRole('list', { name: 'Changes by language' }))
    expect(changes.getAllByRole('listitem').some((li) => li.textContent?.startsWith('haitian-creole: Added'))).toBe(true)
    expect(preview.queryByText('Nothing to publish')).not.toBeInTheDocument()
  })

  it('says it compares with nothing before the first publish', async () => {
    renderApp({ url: '/publish', signedInAs: 'user', beforeRender: (c) => c.setPreview({ ...richPreview, comparedTo: null }) })
    expect(await (await region('Preview')).findByText('Nothing published yet: everything below would be new.')).toBeInTheDocument()
  })

  it('disables Publish with "Nothing to publish" when nothing would change (AC2, AC8 nothing to publish)', async () => {
    renderApp({ url: '/publish', signedInAs: 'user', beforeRender: (c) => c.setPreview(nothing) })
    const preview = await region('Preview')
    expect(await preview.findByText(/the live revision already has the current content/)).toBeInTheDocument()
    await waitFor(() => expect(publishButton()).toHaveAttribute('aria-disabled', 'true'))
    expect(publishButton()).toHaveAccessibleDescription('Nothing to publish')
    await userEvent.click(publishButton())
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('says why there is nothing to publish when no language can be published, not that nothing changed (T012)', async () => {
    const none: RevisionPreview = { ...nothing, summary: { languageCount: 0, appCount: 0 } }
    renderApp({ url: '/publish', signedInAs: 'user', beforeRender: (c) => c.setPreview({ ...none, comparedTo: null }) })
    const preview = await region('Preview')
    expect(await preview.findByText('Nothing to publish: no Active language has an app that can be published.')).toBeInTheDocument()
    expect(preview.queryByText(/already has the current content/)).not.toBeInTheDocument()
  })

  it('says every language would be dropped without claiming the live revision is current (T012)', async () => {
    const dropped: RevisionPreview = {
      ...nothing,
      summary: { languageCount: 0, appCount: 0 },
      changes: [{ langCode: 'en', change: 'dropped', reason: 'not-active', fields: [], order: null, apps: [] }],
    }
    renderApp({ url: '/publish', signedInAs: 'user', beforeRender: (c) => c.setPreview(dropped) })
    const preview = await region('Preview')
    expect(await preview.findByText('Nothing to publish: no Active language has an app that can be published.')).toBeInTheDocument()
    expect(preview.getByRole('list', { name: 'Changes by language' })).toHaveTextContent('en: Dropped: no longer Active')
  })

  it('reads the preview again on "Refresh preview", so a stale "Nothing to publish" doesn\'t block Publish (T019)', async () => {
    const { controls } = renderApp({ url: '/publish', signedInAs: 'user', beforeRender: (c) => c.setPreview(nothing) })
    const preview = await region('Preview')
    await waitFor(() => expect(publishButton()).toHaveAttribute('aria-disabled', 'true'))
    // Someone changes the CMS content meanwhile.
    controls.setPreview(null)
    await userEvent.click(screen.getByRole('button', { name: 'Refresh preview' }))
    expect(await preview.findByRole('list', { name: 'Changes by language' })).toBeInTheDocument()
    expect(publishButton()).not.toHaveAttribute('aria-disabled')
  })

  it('says in the confirmation how many languages and apps will be live (AC3)', async () => {
    renderApp({ url: '/publish', signedInAs: 'admin' })
    await (await region('Preview')).findByRole('list', { name: 'Changes by language' })
    await userEvent.click(publishButton())
    const dialog = await confirmDialog('Publish to app users?')
    expect(dialog.getByText('3 languages and 6 apps will be live. It takes a few seconds.')).toBeInTheDocument()
  })

  it('says when the preview could not be read, keeps Publish with the plain confirmation, and reads it on "Try again" (I3)', async () => {
    renderApp({ url: '/publish', signedInAs: 'user', beforeRender: (c) => c.failNextRevisionsRead('Preview down', 'preview') })
    const preview = await region('Preview')
    expect(await preview.findByText('Preview down')).toBeInTheDocument()
    expect(publishButton()).not.toHaveAttribute('aria-disabled')
    await userEvent.click(publishButton())
    const dialog = await confirmDialog('Publish to app users?')
    expect(dialog.getByText('App users get the current content of every Active language. It takes a few seconds.')).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    await userEvent.click(preview.getByRole('button', { name: 'Try again' }))
    expect(await preview.findByRole('list', { name: 'Changes by language' })).toBeInTheDocument()
  })

  it('reads the preview again after a publish: nothing left to publish (I11)', async () => {
    renderApp({ url: '/publish', signedInAs: 'user' })
    const preview = await region('Preview')
    await preview.findByRole('list', { name: 'Changes by language' })
    await userEvent.click(publishButton())
    await userEvent.click((await confirmDialog('Publish to app users?')).getByRole('button', { name: 'Publish' }))
    await screen.findByText(/^Published revision 4/)
    expect(await preview.findByText('Compared with the live revision 4.')).toBeInTheDocument()
    expect(preview.getByText(/the live revision already has the current content/)).toBeInTheDocument()
    await waitFor(() => expect(publishButton()).toHaveAttribute('aria-disabled', 'true'))
  })

  it('shows the preview to a contributor without Publish (AC7)', async () => {
    renderApp({ url: '/publish', signedInAs: 'contributor' })
    expect(await (await region('Preview')).findByRole('list', { name: 'Changes by language' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument()
  })

  it('has no accessibility violations with changes, problems and nothing to publish', async () => {
    const { container, unmount } = renderApp({ url: '/publish', signedInAs: 'user', beforeRender: (c) => c.setPreview(richPreview) })
    await (await region('Preview')).findByRole('list', { name: 'Problems' })
    expect(await axe(container)).toHaveNoViolations()
    unmount()
    const second = renderApp({ url: '/publish', signedInAs: 'user', beforeRender: (c) => c.setPreview(nothing) })
    await (await region('Preview')).findByText(/the live revision already has the current content/)
    // The state this checks: Publish disabled and described by "Nothing to publish" (T018).
    await waitFor(() => expect(publishButton()).toHaveAccessibleDescription('Nothing to publish'))
    expect(await axe(second.container)).toHaveNoViolations()
  })
})

/** The seed with revision 4, a rollback of revision 1, as the live revision. */
function withLiveRollback(seed: MockDb): MockDb {
  seed.revisions.list.push({
    number: 4,
    state: 'published',
    startedBy: 'editor@curiouslearning.org',
    startedAt: '2026-10-01T10:00:00.000Z',
    finishedAt: '2026-10-01T10:00:02.000Z',
    summary: { languageCount: 1, appCount: 1 },
    warnings: [],
    rollbackOf: 1,
    error: null,
  })
  seed.revisions.files['4'] = seed.revisions.files['1'] ?? []
  return seed
}

describe('PublishPage: rollback banner (spec 025, US2)', () => {
  it('says the live revision is a rollback, and warns what the next Publish publishes (AC4, AC8 rollback banner)', async () => {
    renderApp({ url: '/publish', signedInAs: 'user', seed: withLiveRollback(defaultSeed()) })
    const live = await region('Live revision')
    expect(await live.findByText('Revision 4')).toBeInTheDocument()
    expect(live.getByText('Rollback of revision 1')).toBeInTheDocument()
    const banner = await screen.findByRole('note', { name: 'Rollback is live' })
    expect(banner).toHaveTextContent(
      'App users have revision 1 again. The next Publish publishes the current CMS data, including whatever the rollback undid.',
    )
  })

  it('shows no banner when the live revision is not a rollback', async () => {
    renderApp({ url: '/publish', signedInAs: 'user' })
    await (await region('Live revision')).findByText('Revision 3')
    expect(screen.queryByRole('note', { name: 'Rollback is live' })).not.toBeInTheDocument()
    expect(screen.queryByText(/^Rollback of revision/)).not.toBeInTheDocument()
  })

  it('shows the banner to a contributor too, and has no accessibility violations (AC7)', async () => {
    const { container } = renderApp({ url: '/publish', signedInAs: 'contributor', seed: withLiveRollback(defaultSeed()) })
    await screen.findByRole('note', { name: 'Rollback is live' })
    expect(await axe(container)).toHaveNoViolations()
  })
})

/** The seed with `count` more published revisions after revision 3 (4 … 3 + count). */
function withManyRevisions(seed: MockDb, count: number): MockDb {
  for (let n = 4; n < 4 + count; n += 1) {
    seed.revisions.list.push({
      number: n,
      state: 'published',
      startedBy: 'editor@curiouslearning.org',
      startedAt: '2026-10-01T10:00:00.000Z',
      finishedAt: '2026-10-01T10:00:02.000Z',
      summary: { languageCount: 1, appCount: 1 },
      warnings: [],
      rollbackOf: null,
      error: null,
    })
    seed.revisions.files[String(n)] = seed.revisions.files['1'] ?? []
  }
  return seed
}

const historyItems = async () => {
  const history = await region('History')
  const list = await history.findByRole('list', { name: 'Revisions' })
  // An unstyled list keeps its role in Safari only when it says so (T016).
  expect(list).toHaveAttribute('role', 'list')
  return within(list).getAllByRole('listitem').filter((li) => li.parentElement === list)
}

describe('PublishPage: history (spec 025, US2)', () => {
  it('lists the revisions newest first with number, who, when, summary and state; marks the live one (AC5)', async () => {
    renderApp({ url: '/publish', signedInAs: 'contributor' })
    const [three, two, one] = await historyItems()
    if (!three || !two || !one) throw new Error('three revisions')
    expect(three).toHaveTextContent('Revision 3')
    expect(three).toHaveTextContent('Live')
    expect(three).toHaveTextContent('Published')
    expect(three).toHaveTextContent('by editor@curiouslearning.org')
    expect(three).toHaveTextContent('2 languages, 3 apps')
    expect(within(three).getByRole('time')).toHaveAttribute('datetime', '2026-09-27T10:00:02.000Z')
    expect(two).toHaveTextContent('Revision 2')
    expect(two).toHaveTextContent('Failed')
    expect(two).toHaveTextContent('Files are missing. Re-upload the pack in the Library.')
    expect(two).not.toHaveTextContent('Live')
    expect(one).toHaveTextContent('Revision 1')
    expect(one).toHaveTextContent('1 language, 1 app')
  })

  it('says which revision a rollback put back', async () => {
    renderApp({ url: '/publish', signedInAs: 'user', seed: withLiveRollback(defaultSeed()) })
    const [four] = await historyItems()
    expect(four).toHaveTextContent('Revision 4')
    expect(four).toHaveTextContent('Rollback of revision 1')
  })

  it('shows 20 revisions, then the next ones on "Show more revisions" (I12)', async () => {
    renderApp({ url: '/publish', signedInAs: 'user', seed: withManyRevisions(defaultSeed(), 22) })
    expect(await historyItems()).toHaveLength(20)
    const history = await region('History')
    expect(history.getByText('20 of 25 revisions')).toBeInTheDocument()
    await userEvent.click(history.getByRole('button', { name: 'Show more revisions' }))
    await waitFor(async () => expect(await historyItems()).toHaveLength(25))
    const items = await historyItems()
    expect(items.at(-1)).toHaveTextContent('Revision 1')
    expect(history.queryByRole('button', { name: 'Show more revisions' })).not.toBeInTheDocument()
  })

  it('reads the history again after a publish (I11)', async () => {
    renderApp({ url: '/publish', signedInAs: 'user' })
    await historyItems()
    await userEvent.click(publishButton())
    await userEvent.click((await confirmDialog('Publish to app users?')).getByRole('button', { name: 'Publish' }))
    await waitFor(async () => expect((await historyItems())[0]).toHaveTextContent('Revision 4'))
    expect((await historyItems())[0]).toHaveTextContent('Live')
  })

  it('moves focus to the first newly loaded revision when the last page removes "Show more revisions" (T014)', async () => {
    renderApp({ url: '/publish', signedInAs: 'contributor', seed: withManyRevisions(defaultSeed(), 22) })
    await historyItems()
    const more = (await region('History')).getByRole('button', { name: 'Show more revisions' })
    more.focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(async () => expect((await historyItems())[20]).toHaveFocus())
    expect((await historyItems())[20]).toHaveTextContent('Revision 5')
  })

  it('says when the history could not be read, and reads it on "Try again"', async () => {
    renderApp({ url: '/publish', signedInAs: 'user', beforeRender: (c) => c.failNextRevisionsRead('History down', 'list') })
    const history = await region('History')
    expect(await history.findByText('History down')).toBeInTheDocument()
    await userEvent.click(history.getByRole('button', { name: 'Try again' }))
    expect(await historyItems()).toHaveLength(3)
  })

  it('has no accessibility violations', async () => {
    const { container } = renderApp({ url: '/publish', signedInAs: 'contributor', seed: withLiveRollback(defaultSeed()) })
    await historyItems()
    expect(await axe(container)).toHaveNoViolations()
  })
})

/** The seed with 21 publishes that failed after the live revision 3, so it is on the history's second page. */
function withManyFailedAttempts(seed: MockDb): MockDb {
  withManyRevisions(seed, 21)
  seed.revisions.list = seed.revisions.list.map((r) => (r.number > 3 ? { ...r, state: 'failed', summary: null } : r))
  return seed
}

/** The seed with revision 4, a publish that failed after the live revision 3 (Git Issue 182). */
function withFailedAttempt(seed: MockDb): MockDb {
  seed.revisions.list.push({
    number: 4,
    state: 'failed',
    startedBy: 'editor@curiouslearning.org',
    startedAt: '2026-10-01T10:00:00.000Z',
    finishedAt: '2026-10-01T10:00:02.000Z',
    summary: null,
    warnings: [],
    rollbackOf: null,
    error: { code: 'PUBLISH_NOT_RECORDED', message: 'The files were published, but the revision could not be recorded.' },
  })
  return seed
}

const LATER_ATTEMPT = "Revision 4 was attempted after this one and may have left other files live. Roll back to put this revision's files back."

/** Holds the next read of the live revision until the returned function is called. */
function holdNextLiveRead(api: CmsApi): () => Promise<void> {
  const real = api.revisions.live.bind(api.revisions)
  let release: () => void = () => undefined
  jest.spyOn(api.revisions, 'live').mockImplementationOnce(
    () => new Promise((resolve, reject) => {
      release = () => void real().then(resolve, reject)
    }),
  )
  return () => act(async () => release())
}

const rollbackButton = (n: number) => screen.findByRole('button', { name: `Roll back to this: revision ${String(n)}` })

describe('PublishPage: rollback (spec 025, US3)', () => {
  it('offers "Roll back to this" to editors on older published revisions only (AC5)', async () => {
    renderApp({ url: '/publish', signedInAs: 'user' })
    const [three, two, one] = await historyItems()
    if (!three || !two || !one) throw new Error('three revisions')
    expect(within(one).getByRole('button', { name: 'Roll back to this: revision 1' })).toHaveTextContent('Roll back to this')
    expect(within(two).queryByRole('button')).not.toBeInTheDocument()
    expect(within(three).queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows a contributor the history without "Roll back to this" (AC7)', async () => {
    renderApp({ url: '/publish', signedInAs: 'contributor' })
    await historyItems()
    expect(screen.queryByRole('button', { name: /Roll back/ })).not.toBeInTheDocument()
  })

  it('asks to confirm, naming the revision and its counts; cancelling sends nothing (AC5)', async () => {
    const { api } = renderApp({ url: '/publish', signedInAs: 'user' })
    const rollback = jest.spyOn(api.revisions, 'rollback')
    await userEvent.click(await rollbackButton(1))
    const dialog = await confirmDialog('Roll back to revision 1?')
    expect(
      dialog.getByText('App users get revision 1 again (1 language, 1 app), as a new revision. The CMS content does not change.'),
    ).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(rollback).not.toHaveBeenCalled()
  })

  it('rolls back, says so, and shows the rollback as live everywhere on the page (AC5, AC8 rollback)', async () => {
    renderApp({ url: '/publish', signedInAs: 'admin' })
    const announcer = await screen.findByRole('status', { name: 'Publish result' })
    await userEvent.click(await rollbackButton(1))
    await userEvent.click((await confirmDialog('Roll back to revision 1?')).getByRole('button', { name: 'Roll back' }))
    const result = await screen.findByText('Rolled back to revision 1 as revision 4: 1 language, 1 app.')
    expect(announcer).toContainElement(result)
    const live = await region('Live revision')
    expect(await live.findByText('Revision 4')).toBeInTheDocument()
    expect(live.getByText('Rollback of revision 1')).toBeInTheDocument()
    expect(screen.getByRole('note', { name: 'Rollback is live' })).toBeInTheDocument()
    expect(await (await region('Preview')).findByText('Compared with the live revision 4, a rollback of revision 1.')).toBeInTheDocument()
    await waitFor(async () => expect((await historyItems())[0]).toHaveTextContent('Revision 4'))
  })

  it('shows a rollback that restored a language that is not active', async () => {
    const seed = defaultSeed()
    const en = seed.languages.find((l) => l.code === 'en')
    if (en) en.status = 'retired'
    renderApp({ url: '/publish', signedInAs: 'user', seed })
    await userEvent.click(await rollbackButton(1))
    await userEvent.click((await confirmDialog('Roll back to revision 1?')).getByRole('button', { name: 'Roll back' }))
    const status = await screen.findByRole('status', { name: 'Publish result' })
    expect(await within(status).findByText(/The language "en" is not active in the CMS, but the rollback put it back/)).toBeInTheDocument()
  })

  it('lists the missing apps when the rollback is refused for missing files, and says nothing changed (AC6, AC8 refused rollback)', async () => {
    const { controls } = renderApp({ url: '/publish', signedInAs: 'user' })
    const file = (path: string, appId: string, langCode: string) => ({ path, kind: 'lang-pack', langCode, appId, engine: 'ftm', packId: 'p1' })
    controls.failNextRevision({
      status: 422,
      code: 'MISSING_FILES',
      message: 'Files are missing.',
      details: { missing: [file('static/packs/p1/manifest.json', 'feed-the-monster::en', 'en'), file('static/icons/p1.png', 'feed-the-monster::en', 'en'), file('static/packs/p2/manifest.json', 'word-garden::en', 'en')] },
    })
    await userEvent.click(await rollbackButton(1))
    await userEvent.click((await confirmDialog('Roll back to revision 1?')).getByRole('button', { name: 'Roll back' }))
    const alert = within(await screen.findByRole('alert'))
    expect(alert.getByText("Revision 1 can't be put back: files it needs are missing.")).toBeInTheDocument()
    const apps = within(alert.getByRole('list', { name: 'Missing apps' }))
    const [ftm, wg] = apps.getAllByRole('listitem').filter((li) => li.parentElement?.getAttribute('aria-label') === 'Missing apps')
    expect(ftm).toHaveTextContent('feed-the-monster::en (language en)')
    expect(ftm).toHaveTextContent('static/packs/p1/manifest.json')
    expect(ftm).toHaveTextContent('static/icons/p1.png')
    expect(wg).toHaveTextContent('word-garden::en (language en)')
    expect(alert.getByText('The live content did not change.')).toBeInTheDocument()
    // The failed attempt is in the history now.
    await waitFor(async () => expect((await historyItems())[0]).toHaveTextContent('Failed'))
  })

  it('says plainly when another publish is running', async () => {
    const { controls } = renderApp({ url: '/publish', signedInAs: 'user' })
    const details = { number: 9, startedBy: 'other@curiouslearning.org', startedAt: '2026-11-25T11:58:00.000Z', releasesAt: '2026-11-25T12:08:00.000Z' }
    controls.failNextRevision({ status: 409, code: 'PUBLISH_RUNNING', message: 'A publish is running.', details })
    await userEvent.click(await rollbackButton(1))
    await userEvent.click((await confirmDialog('Roll back to revision 1?')).getByRole('button', { name: 'Roll back' }))
    expect(await screen.findByText(/^A publish by other@curiouslearning\.org is already running\./)).toBeInTheDocument()
  })

  it('does one thing at a time: Publish and "Roll back to this" wait while a rollback runs (T018)', async () => {
    const { api } = renderApp({ url: '/publish', signedInAs: 'user' })
    let finish: () => void = () => undefined
    const real = api.revisions.rollback.bind(api.revisions)
    const rollback = jest.spyOn(api.revisions, 'rollback').mockImplementation(
      (n) => new Promise((resolve, reject) => {
        finish = () => void real(n).then(resolve, reject)
      }),
    )
    const button = await rollbackButton(1)
    // Two activations before the page re-renders open one confirmation and send one rollback.
    act(() => {
      fireEvent.click(button)
      fireEvent.click(button)
    })
    await confirmDialog('Roll back to revision 1?')
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1)
    await userEvent.click((await confirmDialog('Roll back to revision 1?')).getByRole('button', { name: 'Roll back' }))
    await waitFor(() => expect(publishButton()).toHaveAttribute('aria-disabled', 'true'))
    expect(screen.getByRole('button', { name: 'Roll back to this: revision 1' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(publishButton())
    await userEvent.click(screen.getByRole('button', { name: 'Roll back to this: revision 1' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await act(async () => finish())
    await screen.findByText(/^Rolled back to revision 1/)
    expect(rollback).toHaveBeenCalledTimes(1)
  })

  it('disables "Roll back to this" while a publish is running', async () => {
    const seed = defaultSeed()
    seed.revisions.running = { number: 9, startedBy: 'other@curiouslearning.org', startedAt: '2026-11-25T11:58:00.000Z', releasesAt: '2026-11-25T12:08:00.000Z' }
    renderApp({ url: '/publish', signedInAs: 'user', seed })
    await waitFor(async () => expect(await rollbackButton(1)).toHaveAttribute('aria-disabled', 'true'))
  })

  it.each(['user', 'admin'] as const)('has no accessibility violations in the history with an editor\'s buttons, enabled and disabled (%s, T018)', async (role) => {
    const { container, unmount } = renderApp({ url: '/publish', signedInAs: role })
    await rollbackButton(1)
    expect(await axe(container)).toHaveNoViolations()
    unmount()
    const seed = defaultSeed()
    seed.revisions.running = { number: 9, startedBy: 'other@curiouslearning.org', startedAt: '2026-11-25T11:58:00.000Z', releasesAt: '2026-11-25T12:08:00.000Z' }
    const busy = renderApp({ url: '/publish', signedInAs: role, seed })
    await waitFor(async () => expect(await rollbackButton(1)).toHaveAttribute('aria-disabled', 'true'))
    expect(await axe(busy.container)).toHaveNoViolations()
  })

  it('keeps the loaded pages and the focus after a rollback from a later page (T013)', async () => {
    renderApp({ url: '/publish', signedInAs: 'user', seed: withManyRevisions(defaultSeed(), 22) })
    await historyItems()
    await userEvent.click((await region('History')).getByRole('button', { name: 'Show more revisions' }))
    await waitFor(async () => expect(await historyItems()).toHaveLength(25))
    const button = await rollbackButton(1)
    button.focus()
    await userEvent.keyboard('{Enter}')
    await userEvent.click((await confirmDialog('Roll back to revision 1?')).getByRole('button', { name: 'Roll back' }))
    await screen.findByText(/^Rolled back to revision 1 as revision 26/)
    await waitFor(async () => expect((await historyItems())[0]).toHaveTextContent('Revision 26'))
    expect(await historyItems()).toHaveLength(26)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Roll back to this: revision 1' })).toHaveFocus())
  })

  it('offers the live revision after a failed attempt, says why, and puts it back (Git Issue 182)', async () => {
    renderApp({ url: '/publish', signedInAs: 'user', seed: withFailedAttempt(defaultSeed()) })
    const button = await rollbackButton(3)
    expect((await historyItems())[1]).toContainElement(button)
    expect(button).toHaveAccessibleDescription(LATER_ATTEMPT)
    // Older revisions keep their button, without a reason.
    expect(await rollbackButton(1)).not.toHaveAccessibleDescription()
    await userEvent.click(button)
    const dialog = await confirmDialog('Roll back to revision 3?')
    expect(dialog.getByText(/^Revision 4 was attempted after revision 3 and may have left other files live\. App users get revision 3 again/)).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Roll back' }))
    expect(await screen.findByText('Rolled back to revision 3 as revision 5: 2 languages, 3 apps.')).toBeInTheDocument()
    await waitFor(async () => expect((await historyItems())[0]).toHaveTextContent('Live'))
    // Revision 5 is live and the newest: no reason, and no button on it. Revision 3 is an older one, still focused.
    expect(screen.queryByText(LATER_ATTEMPT)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Roll back to this: revision 5' })).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Roll back to this: revision 3' })).toHaveFocus())
  })

  it('offers the live revision as soon as a publish fails on this page (Git Issue 182)', async () => {
    const { controls } = renderApp({ url: '/publish', signedInAs: 'user' })
    await historyItems()
    expect(screen.queryByRole('button', { name: 'Roll back to this: revision 3' })).not.toBeInTheDocument()
    controls.failNextRevision({ status: 503, code: 'PUBLISH_NOT_RECORDED', message: 'Not recorded.', details: {} })
    await userEvent.click(publishButton())
    await userEvent.click((await confirmDialog('Publish to app users?')).getByRole('button', { name: 'Publish' }))
    expect(await rollbackButton(3)).toHaveAccessibleDescription(LATER_ATTEMPT)
  })

  it('says where to find the live revision when many attempts failed after it, until it is loaded (Git Issue 182)', async () => {
    const hint =
      'Revision 24 was attempted after this one and may have left other files live. To roll back to revision 3, use "Show more revisions" in the history until it shows.'
    renderApp({ url: '/publish', signedInAs: 'user', seed: withManyFailedAttempts(defaultSeed()) })
    expect(await historyItems()).toHaveLength(20)
    expect((await region('Live revision')).getByText(hint)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Show more revisions' }))
    expect(await rollbackButton(3)).toHaveAccessibleDescription(/^Revision 24 was attempted after this one/)
    expect(screen.queryByText(hint)).not.toBeInTheDocument()
  })

  it('does not say it to a contributor, who cannot roll back (Git Issue 182)', async () => {
    renderApp({ url: '/publish', signedInAs: 'contributor', seed: withManyFailedAttempts(defaultSeed()) })
    expect(await historyItems()).toHaveLength(20)
    expect(screen.queryByText(/may have left other files live/)).not.toBeInTheDocument()
  })

  it("asks nothing and shows the current data when a colleague's publish landed meanwhile (Git Issue 182)", async () => {
    const { controls } = renderApp({ url: '/publish', signedInAs: 'user', seed: withFailedAttempt(defaultSeed()) })
    const button = await rollbackButton(3)
    const revisions = controls.db.revisions
    const three = revisions.list.find((r) => r.number === 3)
    if (!three) throw new Error('revision 3')
    revisions.list.push({ ...three, number: 5, startedBy: 'other@curiouslearning.org' })
    revisions.files['5'] = revisions.files['3'] ?? []
    await userEvent.click(button)
    const alert = within(await screen.findByRole('alert'))
    expect(alert.getByText('The live content changed meanwhile: revision 5 is live now. Nothing was rolled back.')).toBeInTheDocument()
    expect(alert.getByText('Check the live revision and the history, then choose again.')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(revisions.list).toHaveLength(5)
    await waitFor(async () => expect((await historyItems())[0]).toHaveTextContent('Revision 5PublishedLive'))
    expect((await region('Live revision')).getByText('Revision 5')).toBeInTheDocument()
    expect(screen.queryByText(LATER_ATTEMPT)).not.toBeInTheDocument()
  })

  it('asks nothing when what is live could not be read again, and says so (Git Issue 182)', async () => {
    const { controls } = renderApp({ url: '/publish', signedInAs: 'user' })
    const button = await rollbackButton(1)
    controls.failNextRevisionsRead('Live is down', 'live')
    await userEvent.click(button)
    const alert = within(await screen.findByRole('alert'))
    expect(alert.getByText("What is live now couldn't be read, so nothing was rolled back.")).toBeInTheDocument()
    expect(alert.getByText('Live is down')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(controls.db.revisions.list).toHaveLength(3)
  })

  it('says that the later attempt is still running, and why the live revision is offered once it failed (Git Issue 182)', async () => {
    const seed = defaultSeed()
    seed.revisions.running = { number: 4, startedBy: 'other@curiouslearning.org', startedAt: '2026-11-25T11:58:00.000Z', releasesAt: '2026-11-25T12:08:00.000Z' }
    const { controls } = renderApp({ url: '/publish', signedInAs: 'user', seed })
    const button = await rollbackButton(3)
    expect(button).toHaveAccessibleDescription('Revision 4 is still running.')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect((await historyItems())[0]).toHaveTextContent('Revision 4Running')
    withFailedAttempt(controls.db)
    controls.db.revisions.running = null
    await userEvent.click(screen.getByRole('button', { name: 'Check again' }))
    await waitFor(() => expect(button).toHaveAccessibleDescription(LATER_ATTEMPT))
    expect(button).not.toHaveAttribute('aria-disabled')
  })

  it('shows a contributor neither the button nor the reason after a failed attempt (Git Issue 182)', async () => {
    renderApp({ url: '/publish', signedInAs: 'contributor', seed: withFailedAttempt(defaultSeed()) })
    expect((await historyItems())[0]).toHaveTextContent('Failed')
    expect(screen.queryByRole('button', { name: /Roll back/ })).not.toBeInTheDocument()
    expect(screen.queryByText(LATER_ATTEMPT)).not.toBeInTheDocument()
  })

  it('does not ask once the editor left the page while it read what is live (Git Issue 182)', async () => {
    const { api } = renderApp({ url: '/publish', signedInAs: 'user' })
    const button = await rollbackButton(1)
    const release = holdNextLiveRead(api)
    await userEvent.click(button)
    await userEvent.click(screen.getByRole('link', { name: 'Languages' }))
    await screen.findByRole('heading', { level: 1, name: 'Languages' })
    await release()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('offers the live revision after an attempt that stopped without an outcome, not calling it running (Git Issue 182)', async () => {
    const seed = withFailedAttempt(defaultSeed())
    // Past the API's 10-minute limit: the history still has the row as running, the live status no longer names it.
    seed.revisions.list = seed.revisions.list.map((r) => (r.number === 4 ? { ...r, state: 'running', finishedAt: null, error: null } : r))
    renderApp({ url: '/publish', signedInAs: 'user', seed })
    const button = await rollbackButton(3)
    expect(button).toHaveAccessibleDescription(LATER_ATTEMPT)
    await userEvent.click(button)
    expect((await confirmDialog('Roll back to revision 3?')).getByText(/^Revision 4 was attempted after revision 3/)).toBeInTheDocument()
  })

  it('announces a repeated refusal again, and keeps no old message behind the confirmation (Git Issue 182)', async () => {
    const { controls } = renderApp({ url: '/publish', signedInAs: 'user' })
    const button = await rollbackButton(1)
    controls.failNextRevisionsRead('Live is down', 'live')
    await userEvent.click(button)
    const first = await screen.findByRole('alert')
    await waitFor(() => expect(button).not.toHaveAttribute('aria-disabled'))
    controls.failNextRevisionsRead('Live is down', 'live')
    await userEvent.click(button)
    // A new alert, not the old one left in place: that is what a screen reader announces.
    await waitFor(() => expect(first).not.toBeInTheDocument())
    expect(await screen.findByText('Live is down')).toBeInTheDocument()
    await waitFor(() => expect(button).not.toHaveAttribute('aria-disabled'))
    await userEvent.click(button)
    await confirmDialog('Roll back to revision 1?')
    expect(screen.queryByText('Live is down')).not.toBeInTheDocument()
  })

  it('disables the buttons while it reads what is live, then asks (Git Issue 182)', async () => {
    const { api } = renderApp({ url: '/publish', signedInAs: 'user' })
    const button = await rollbackButton(1)
    const release = holdNextLiveRead(api)
    await userEvent.click(button)
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(publishButton()).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveFocus()
    await release()
    await userEvent.click((await confirmDialog('Roll back to revision 1?')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(button).not.toHaveAttribute('aria-disabled'))
    await waitFor(() => expect(button).toHaveFocus())
  })

  it('moves the focus to "Live revision" when the refusal\'s reload fails too and takes the button away (Git Issue 182)', async () => {
    const { controls } = renderApp({ url: '/publish', signedInAs: 'user' })
    const button = await rollbackButton(1)
    controls.setOffline(true)
    await userEvent.click(button)
    expect(await screen.findByText("What is live now couldn't be read, so nothing was rolled back.")).toBeInTheDocument()
    await waitFor(() => expect(button).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Live revision' })).toHaveFocus())
  })

  it('waits with "Roll back to this" until the action just made shows in the history (Git Issue 182)', async () => {
    const { api, controls } = renderApp({ url: '/publish', signedInAs: 'user' })
    const button = await rollbackButton(1)
    const real = api.revisions.list.bind(api.revisions)
    let release: () => void = () => undefined
    jest.spyOn(api.revisions, 'list').mockImplementationOnce(
      (page) => new Promise((resolve, reject) => {
        release = () => void real(page).then(resolve, reject)
      }),
    )
    controls.failNextRevision({ status: 503, code: 'PUBLISH_NOT_RECORDED', message: 'Not recorded.', details: {} })
    await userEvent.click(publishButton())
    await userEvent.click((await confirmDialog('Publish to app users?')).getByRole('button', { name: 'Publish' }))
    await screen.findByRole('alert')
    await waitFor(() => expect(publishButton()).not.toHaveAttribute('aria-disabled'))
    expect(button).toHaveAttribute('aria-disabled', 'true')
    await act(async () => release())
    await waitFor(() => expect(button).not.toHaveAttribute('aria-disabled'))
    await userEvent.click(button)
    expect(await confirmDialog('Roll back to revision 1?')).toBeDefined()
  })

  it('has no accessibility violations with the live revision offered (Git Issue 182)', async () => {
    const { container } = renderApp({ url: '/publish', signedInAs: 'user', seed: withFailedAttempt(defaultSeed()) })
    await rollbackButton(3)
    expect(await axe(container)).toHaveNoViolations()
  })

  it('has no accessibility violations with the confirmation open and after a refused rollback', async () => {
    const { container, controls } = renderApp({ url: '/publish', signedInAs: 'user' })
    await userEvent.click(await rollbackButton(1))
    await confirmDialog('Roll back to revision 1?')
    expect(await axe(container.ownerDocument.body)).toHaveNoViolations()
    controls.failNextRevision({ status: 422, code: 'MISSING_FILES', message: 'Files are missing.', details: { missing: [{ path: 'a', kind: 'icon', langCode: 'en', appId: 'x::en', engine: 'x', packId: 'p' }] } })
    await userEvent.click((await confirmDialog('Roll back to revision 1?')).getByRole('button', { name: 'Roll back' }))
    await screen.findByRole('alert')
    expect(await axe(container)).toHaveNoViolations()
  })
})
