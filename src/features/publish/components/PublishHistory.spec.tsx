import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'
import type { RevisionPreview } from '@/shared/api'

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
