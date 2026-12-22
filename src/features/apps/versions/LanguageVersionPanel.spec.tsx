import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Language } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderRoute } from '@/test/render'

import { LanguageVersionPanel } from './LanguageVersionPanel'

const APP = PREVIEW_SEED_IDS.app
const CONTENT = PREVIEW_SEED_IDS.moved

jest.setTimeout(30_000)

/** The references preview's "English – ready for 3.0.0" at revision 2, which references letters and sounds. */
async function render() {
  const mock = createMockApi({ signedInAs: 'user' })
  const content = await mock.api.appContents.get(APP, CONTENT, { schemaRevision: 2 })
  const languages: Language[] = (await mock.api.languages.list()).filter((l) => l.status !== 'retired')
  const onCreated = jest.fn()
  const view = renderRoute(<LanguageVersionPanel appId={APP} content={content} languages={languages} onCreated={onCreated} />, { role: 'user', api: mock.api, controls: mock.controls })
  await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument())
  return { mock, onCreated, view }
}

const check = () => userEvent.click(screen.getByRole('button', { name: 'Check the library' }))

describe('LanguageVersionPanel: another language’s version, filled from its library (Git Issue 55)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('offers every pickable language but the document’s own, and the source’s name to start with', async () => {
    await render()
    const section = screen.getByRole('region', { name: 'Another language’s version' })
    const options = within(within(section).getByLabelText('Target language')).getAllByRole('option').map((o) => o.textContent)
    expect(options).toContain('Hindi (hi)')
    expect(options).not.toContain('English (en)')
    expect(within(section).getByLabelText('Name of the new version')).toHaveValue('English – ready for 3.0.0')
  })

  it('names the new version after the chosen language, and keeps a name the editor typed (browser check)', async () => {
    await render()
    const field = screen.getByLabelText('Name of the new version')
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'hi')
    expect(field).toHaveValue('Hindi – ready for 3.0.0')
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'haitian-creole')
    expect(field).toHaveValue('Haitian Creole – ready for 3.0.0')
    await userEvent.type(field, ' (draft)')
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'hi')
    expect(field).toHaveValue('Haitian Creole – ready for 3.0.0 (draft)')
  })

  it('checks without storing and lists what the target library lacks, grouped by type, with the focus on the result', async () => {
    const { mock, view } = await render()
    const call = jest.spyOn(mock.api.appContents, 'createLanguageVersion')
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'haitian-creole')
    await check()
    const heading = await screen.findByRole('heading', { name: 'Result for Haitian Creole' })
    await waitFor(() => expect(heading).toHaveFocus())
    expect(call).toHaveBeenCalledWith(APP, CONTENT, { langCode: 'haitian-creole', name: 'Haitian Creole – ready for 3.0.0', schemaRevision: 2, dryRun: true })
    // The references preview's sample data: 83 references, 61 in Haitian Creole's library, 18 letters and 4 sounds not.
    expect(screen.getByText('61 of 83 references found in Haitian Creole.')).toBeInTheDocument()
    expect(screen.getByText('Missing in Haitian Creole: add these to its library, then check again.')).toBeInTheDocument()
    // One row per distinct item (browser check): the letter c in 18 places and its sound in 4, the places folded.
    const letters = screen.getByRole('list', { name: 'Graphemes (1 item, 18 places)' })
    expect(within(letters).getAllByRole('listitem').filter((li) => li.parentElement === letters)).toHaveLength(1)
    const row = within(letters).getByText('c, in 18 places')
    expect(within(row.closest('details') as HTMLElement).getAllByText(/^\//)).toHaveLength(18)
    expect(within(screen.getByRole('list', { name: 'Sounds (1 item, 4 places)' })).getByText(/^c \/[^/]+\/, in 4 places$/)).toBeInTheDocument()
    expect(screen.getByText(/^Pairings to check \(\d+ pairings, 61 places\)$/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create draft' })).not.toBeInTheDocument()
    expect(mock.controls.db.contentDrafts.filter((d) => d.source === 'generated')).toHaveLength(0)
    expect(await axe(view.container)).toHaveNoViolations()
  })

  it('creates the draft when nothing is missing and hands it to the page', async () => {
    const { mock, onCreated } = await render()
    const call = jest.spyOn(mock.api.appContents, 'createLanguageVersion')
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'hi')
    await userEvent.clear(screen.getByLabelText('Name of the new version'))
    await userEvent.type(screen.getByLabelText('Name of the new version'), 'Hindi – ready')
    await check()
    expect(await screen.findByText(/^(\d+) of \1 references found in Hindi\.$/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Create draft' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1))
    expect(call).toHaveBeenLastCalledWith(APP, CONTENT, { langCode: 'hi', name: 'Hindi – ready', schemaRevision: 2 })
    expect(onCreated.mock.calls[0]?.[0]).toMatchObject({ name: 'Hindi – ready', langCode: 'hi', proposed: true, version: { source: 'generated', draftStatus: 'pending' } })
  })

  it('lists every pairing to check before "Create draft", and hands them to the page (review)', async () => {
    const { onCreated } = await render()
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'hi')
    await check()
    const summary = await screen.findByText(/^Pairings to check \(\d+ pairings, 83 places\)$/)
    // One row per distinct pairing (browser check), far fewer than the 83 places, each with its places folded.
    const rows = within(summary.closest('details') as HTMLElement).getAllByText(/^\S.* → \S.*, in \d+ places?$/)
    expect(summary).toHaveTextContent(`Pairings to check (${String(rows.length)} pairings, 83 places)`)
    expect(rows.length).toBeLessThan(83)
    expect(rows.map((r) => Number(/in (\d+) place/.exec(r.textContent ?? '')?.[1])).reduce((a, b) => a + b, 0)).toBe(83)
    await userEvent.click(screen.getByRole('button', { name: 'Create draft' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1))
    expect(onCreated.mock.calls[0]?.[1]).toHaveLength(83)
  })

  it('says before "Create draft" that it replaces the target’s draft waiting for review, and who wrote it (review)', async () => {
    const { mock } = await render()
    // The draft waiting for review is on the target found by the default name, "Hindi – ready for 3.0.0".
    await mock.api.appContents.createLanguageVersion(APP, CONTENT, { langCode: 'hi', name: 'Hindi – ready for 3.0.0', schemaRevision: 2 })
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'hi')
    await check()
    expect(await screen.findByText('This replaces the draft waiting for review, generated from another language’s version by editor@curiouslearning.org.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create draft' })).toBeInTheDocument()
  })

  it('lists the references that need a choice, with the items they could be, and offers no "Create draft" (review)', async () => {
    const { mock } = await render()
    const answer = await mock.api.appContents.createLanguageVersion(APP, CONTENT, { langCode: 'hi', schemaRevision: 2, dryRun: true })
    const choice = { path: '/Levels/0/Letter', type: 'grapheme' as const, sourceId: 's', label: 'c', candidates: [{ id: 'a', label: 'c' }, { id: 'b', label: 'ch' }] }
    jest.spyOn(mock.api.appContents, 'createLanguageVersion').mockResolvedValueOnce({ ...answer, ready: false, matched: [], needsChoice: [choice, { ...choice, path: '/Levels/1/Letter' }] })
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'hi')
    await check()
    expect(await screen.findByRole('heading', { name: 'Needs a choice (1 item, 2 places)' })).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Graphemes (1 item, 2 places)' })).getByText('c: c or ch, in 2 places')).toBeInTheDocument()
    expect(screen.getByText(/This page cannot choose yet/)).toBeInTheDocument()
    expect(screen.queryByText(/^Missing in Hindi/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create draft' })).not.toBeInTheDocument()
  })

  it('clears the result when the language or the name changes', async () => {
    await render()
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'hi')
    await check()
    expect(await screen.findByRole('button', { name: 'Create draft' })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Name of the new version'), '!')
    expect(screen.queryByRole('button', { name: 'Create draft' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /^Result for/ })).not.toBeInTheDocument()
  })

  it('asks for a language before checking', async () => {
    const { mock } = await render()
    const call = jest.spyOn(mock.api.appContents, 'createLanguageVersion')
    await check()
    expect(screen.getByText('Choose a language.')).toBeInTheDocument()
    expect(screen.getByLabelText('Target language')).toHaveAttribute('aria-invalid', 'true')
    expect(call).not.toHaveBeenCalled()
  })

  it('says why a check was refused, with the problems of a 422', async () => {
    const { mock } = await render()
    jest.spyOn(mock.api.appContents, 'createLanguageVersion').mockRejectedValueOnce(
      new ApiError('Content does not match the app schema 3.0.0 (1 problem)', 422, { code: 'CONTENT_INVALID', issues: [{ path: '/title', code: 'required', message: 'is required' }] }),
    )
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'hi')
    await check()
    expect(await screen.findByText('Content does not match the app schema 3.0.0 (1 problem)')).toBeInTheDocument()
    expect(screen.getByText(/is required/)).toBeInTheDocument()
  })
})
