import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'
import type { RevisionPreview } from '@/shared/api'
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
    expect(en).toHaveTextContent('Feed the Monster (ftm::en): dropped')
    expect(es).toHaveTextContent('es: Changed: name')
    expect(es).toHaveTextContent('Alimenta (ftm::es): changed')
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
