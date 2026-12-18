import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderRoute } from '@/test/render'

import { ContentFormPage } from '../components/ContentFormPage'

const APP = PREVIEW_SEED_IDS.app

jest.setTimeout(30_000)

function render(contentId: string, query = '', role: Role = 'user', mock = createMockApi({ signedInAs: role })) {
  renderRoute(<ContentFormPage />, { path: '/apps/:id/contents/:contentId', url: `/apps/${APP}/contents/${contentId}${query}`, role, api: mock.api, controls: mock.controls })
  return mock
}

describe('ContentVersionStatus: flags and re-resolve on the content page (spec 013, US6)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('says a shown version is not for the active schema version, and opens the active one (scenario 2)', async () => {
    render(PREVIEW_SEED_IDS.moved, '?schemaRevision=2')
    const note = await screen.findByText(/^This version is for 3\.0\.0; the active schema version is 2\.1\.0\./)
    expect(note).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Open the version for 2.1.0' }))
    expect(await screen.findByText('App: FTM references preview · the form is schema 2.1.0 (revision 1, active)')).toBeInTheDocument()
  })

  it('offers editors "Create version for" the active schema version when the content has none', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const ready = await mock.api.appContents.get(APP, PREVIEW_SEED_IDS.moved, { schemaRevision: 2 })
    const created = await mock.api.appContents.create(APP, { name: 'Only for 3.0.0', langCode: 'en', data: ready.data, schemaRevision: 2 })
    mock.controls.signInAs('user')
    render(created.id, '', 'user', mock)
    expect(await screen.findByText('Not published: no version for the active schema')).toBeInTheDocument()
    expect(screen.getByText('Schema outdated')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create version for 2.1.0' })).toBeInTheDocument()
  })

  it('lists the shown version’s outdated references in words, and re-resolves that revision (scenarios 3, 4)', async () => {
    const mock = render(PREVIEW_SEED_IDS.outdated, '?schemaRevision=2')
    const resolve = jest.spyOn(mock.api.appContents, 'resolve')
    const list = within(await screen.findByRole('list', { name: 'Outdated references' }))
    expect(list.getAllByRole('listitem').map((li) => li.textContent)).toContain(`Grapheme ${seedIds.grapheme('c')} at /Levels/0/Puzzles/0/foilstones/0/StoneText: changed since it was resolved.`)
    await userEvent.click(screen.getByRole('button', { name: 'Re-resolve' }))
    expect(await screen.findByText('References re-resolved')).toBeInTheDocument()
    expect(resolve).toHaveBeenCalledWith(APP, PREVIEW_SEED_IDS.outdated, { schemaRevision: 2 })
    await screen.findByText('App: FTM references preview · the form is schema 3.0.0 (revision 2)')
    expect(screen.queryByRole('list', { name: 'Outdated references' })).not.toBeInTheDocument()
  })

  it('shows the issues of a refused re-resolve and keeps the flag (edge case)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.appContents, 'resolve').mockRejectedValue(
      new ApiError('Content does not match (1 problem)', 422, { code: 'CONTENT_INVALID', issues: [{ path: '/Levels/0/prompt', message: 'gone', code: 'REFERENCE_NOT_FOUND' }] }),
    )
    render(PREVIEW_SEED_IDS.outdated, '?schemaRevision=2', 'user', mock)
    await userEvent.click(await screen.findByRole('button', { name: 'Re-resolve' }))
    expect(await screen.findByText('/Levels/0/prompt: The chosen item no longer exists in the CMS. Choose another. (gone)')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Outdated references' })).toBeInTheDocument()
  })

  it('lists an outdated sentence reference as a sentence (Git Issue 114)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const [sentence] = await mock.api.sentences.list('en')
    if (!sentence) throw new Error('no seed')
    const app = await mock.api.apps.create({
      name: 'Phrases game',
      url: 'https://games.example.org/phrases/',
      definition: { format: 'cms-definition/1', schemaVersion: '1.0.0', root: { type: 'object', fields: [{ key: 'Line', required: true, node: { type: 'reference', to: ['sentence'] } }] }, definitions: {} },
    })
    const content = await mock.api.appContents.create(app.id, { name: 'English phrases', langCode: 'en', data: { Line: { type: 'sentence', id: sentence.id } } })
    await mock.api.sentences.update(sentence.id, { text: 'The cat sat down.' })
    mock.controls.signInAs('user')
    renderRoute(<ContentFormPage />, { path: '/apps/:id/contents/:contentId', url: `/apps/${app.id}/contents/${content.id}`, role: 'user', api: mock.api, controls: mock.controls })
    const list = within(await screen.findByRole('list', { name: 'Outdated references' }))
    expect(list.getAllByRole('listitem').map((li) => li.textContent)).toEqual([`Sentence ${sentence.id} at /Line: changed since it was resolved.`])
  })

  it('offers contributors no Re-resolve', async () => {
    render(PREVIEW_SEED_IDS.outdated, '?schemaRevision=2', 'contributor')
    await screen.findByRole('list', { name: 'Outdated references' })
    expect(screen.queryByRole('button', { name: 'Re-resolve' })).not.toBeInTheDocument()
  })
})
