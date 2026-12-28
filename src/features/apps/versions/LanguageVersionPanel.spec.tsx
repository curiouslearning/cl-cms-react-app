import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Language, type LanguageVersionResult } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderRoute } from '@/test/render'

import { LanguageVersionPanel } from './LanguageVersionPanel'

const APP = PREVIEW_SEED_IDS.app
const CONTENT = PREVIEW_SEED_IDS.moved
const LOOK_ALIKE = 'a5500000-0000-4000-8000-000000000170'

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

/** An answer the test gives when it chooses. */
function deferred<T>() {
  let resolve: (value: T) => void = () => undefined
  let reject: (error: unknown) => void = () => undefined
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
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

  /** Hindi with a second letter that reads like "c" ("C", the same slug): the letter and its sound need a choice. */
  async function withLookAlike() {
    const all = await render()
    const { db } = all.mock.controls
    const twin = db.graphemes.find((g) => g.languageCode === 'hi' && g.text === 'c')
    if (!twin) throw new Error('the seed has no Hindi c')
    db.graphemes.push({ ...twin, id: LOOK_ALIKE, text: 'C' })
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'hi')
    await check()
    await screen.findByRole('heading', { name: 'Needs a choice (2 items, 22 places)' })
    const soundId = db.sounds.find((s) => s.graphemeId === twin.id)?.id ?? ''
    return { ...all, soundId }
  }
  const letterPicker = () => screen.getByRole('combobox', { name: 'Grapheme for c' })
  const soundPicker = () => screen.getByRole('combobox', { name: /^Sound for c \// })

  it('gives each item that needs a choice a picker with its candidates, and creates the draft with the choices (Git Issue 170)', async () => {
    const { mock, onCreated, view, soundId } = await withLookAlike()
    const call = jest.spyOn(mock.api.appContents, 'createLanguageVersion')
    expect(within(letterPicker()).getAllByRole('option').map((o) => o.textContent)).toEqual(['Choose one', 'c', 'C'])
    expect(letterPicker()).toHaveValue('')
    expect(screen.queryByText(/^The draft was not created/)).not.toBeInTheDocument()
    expect(screen.getByText(/Choose one for each: 0 of 2 chosen\.$/)).toBeInTheDocument()
    expect(screen.queryByText(/^Missing in Hindi/)).not.toBeInTheDocument()
    expect(await axe(view.container)).toHaveNoViolations()

    await userEvent.selectOptions(letterPicker(), 'C')
    expect(screen.getByText(/1 of 2 chosen\.$/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create draft' })).not.toBeInTheDocument()
    await userEvent.selectOptions(soundPicker(), soundId)
    await userEvent.click(screen.getByRole('button', { name: 'Create draft' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1))
    expect(call).toHaveBeenLastCalledWith(APP, CONTENT, {
      langCode: 'hi',
      name: 'Hindi – ready for 3.0.0',
      schemaRevision: 2,
      choices: [
        { type: 'grapheme', sourceId: seedIds.grapheme('c'), targetId: LOOK_ALIKE },
        { type: 'sound', sourceId: seedIds.sound('c'), targetId: soundId },
      ],
    })
  })

  it('keeps the choices for a new check of the same language, and forgets them with the language (Git Issue 170)', async () => {
    await withLookAlike()
    await userEvent.selectOptions(letterPicker(), 'C')
    await userEvent.type(screen.getByLabelText('Name of the new version'), '!')
    await check()
    await screen.findByRole('heading', { name: 'Result for Hindi' })
    expect(letterPicker()).toHaveValue(LOOK_ALIKE)
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'haitian-creole')
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'hi')
    await check()
    await screen.findByRole('heading', { name: 'Result for Hindi' })
    expect(letterPicker()).toHaveValue('')
  })

  it('disables the pickers, not the language, while the same language is checked again (Git Issue 170, review)', async () => {
    const { mock } = await withLookAlike()
    const again = await mock.api.appContents.createLanguageVersion(APP, CONTENT, { langCode: 'hi', schemaRevision: 2, dryRun: true })
    const late = deferred<LanguageVersionResult>()
    jest.spyOn(mock.api.appContents, 'createLanguageVersion').mockReturnValueOnce(late.promise)
    await check()
    expect(letterPicker()).toBeDisabled()
    expect(screen.getByLabelText('Target language')).toBeEnabled()
    late.resolve(again)
    await waitFor(() => expect(letterPicker()).toBeEnabled())
  })

  it('offers no "Create draft" while something is missing, whatever is chosen (Git Issue 170)', async () => {
    const { mock } = await render()
    const answer = await mock.api.appContents.createLanguageVersion(APP, CONTENT, { langCode: 'haitian-creole', schemaRevision: 2, dryRun: true })
    const choice = { path: '/Levels/0/Word', type: 'word' as const, sourceId: 's', label: 'bat', candidates: [{ id: 'a', label: 'popo' }, { id: 'b', label: 'popo' }] }
    jest.spyOn(mock.api.appContents, 'createLanguageVersion').mockResolvedValueOnce({ ...answer, needsChoice: [choice] })
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'haitian-creole')
    await check()
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Word for bat' }), 'popo (2 of 2)')
    expect(screen.getByText(/1 of 1 chosen\.$/)).toBeInTheDocument()
    expect(screen.getByText(/^Missing in Haitian Creole/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create draft' })).not.toBeInTheDocument()
  })

  it('shows what a create could not store and sends the choices already made with the next one (Git Issue 170)', async () => {
    const { mock, onCreated, soundId } = await withLookAlike()
    const real = mock.api.appContents.createLanguageVersion
    const partly = await real(APP, CONTENT, { langCode: 'hi', schemaRevision: 2, choices: [{ type: 'grapheme', sourceId: seedIds.grapheme('c'), targetId: LOOK_ALIKE }] })
    await userEvent.selectOptions(letterPicker(), 'C')
    await userEvent.selectOptions(soundPicker(), soundId)
    const late = deferred<LanguageVersionResult>()
    const call = jest.spyOn(mock.api.appContents, 'createLanguageVersion').mockReturnValueOnce(late.promise)
    await userEvent.click(screen.getByRole('button', { name: 'Create draft' }))
    expect(letterPicker()).toBeDisabled()
    late.resolve(partly)
    expect(await screen.findByRole('heading', { name: 'Needs a choice (1 item, 4 places)' })).toBeInTheDocument()
    expect(screen.getByText('The draft was not created: the library changed since the check.')).toBeInTheDocument()
    expect(onCreated).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Create draft' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1))
    expect(call.mock.calls[1]?.[2].choices).toEqual([
      { type: 'grapheme', sourceId: seedIds.grapheme('c'), targetId: LOOK_ALIKE },
      { type: 'sound', sourceId: seedIds.sound('c'), targetId: soundId },
    ])
  })

  it('keeps the choices for the check after a refused create (Git Issue 170, review)', async () => {
    const { mock, soundId } = await withLookAlike()
    await userEvent.selectOptions(letterPicker(), 'C')
    await userEvent.selectOptions(soundPicker(), soundId)
    jest.spyOn(mock.api.appContents, 'createLanguageVersion').mockRejectedValueOnce(new ApiError('Content does not match the app schema 3.0.0', 422, { code: 'CONTENT_INVALID' }))
    await userEvent.click(screen.getByRole('button', { name: 'Create draft' }))
    expect(await screen.findByText('Content does not match the app schema 3.0.0')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create draft' })).not.toBeInTheDocument()
    await check()
    await screen.findByRole('heading', { name: 'Result for Hindi' })
    expect(letterPicker()).toHaveValue(LOOK_ALIKE)
    expect(soundPicker()).toHaveValue(soundId)
    expect(screen.getByRole('button', { name: 'Create draft' })).toBeInTheDocument()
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

  it.each([
    ['a result', (settle: { answer: () => void; refuse: () => void }) => settle.answer()],
    ['a refusal', (settle: { answer: () => void; refuse: () => void }) => settle.refuse()],
  ])('drops %s that arrives after the language was switched, and checks the new one without waiting for it (Git Issue 170)', async (_, arrive) => {
    const { mock, onCreated } = await render()
    const real = mock.api.appContents.createLanguageVersion
    const late = deferred<LanguageVersionResult>()
    const hindi = await real(APP, CONTENT, { langCode: 'hi', schemaRevision: 2, dryRun: true })
    const call = jest.spyOn(mock.api.appContents, 'createLanguageVersion').mockReturnValueOnce(late.promise)
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'hi')
    await check()
    expect(screen.getByText('Checking…')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'haitian-creole')
    expect(screen.queryByText('Checking…')).not.toBeInTheDocument()
    await check()
    expect(await screen.findByRole('heading', { name: 'Result for Haitian Creole' })).toBeInTheDocument()
    await act(async () => {
      arrive({ answer: () => late.resolve(hindi), refuse: () => late.reject(new ApiError('Hindi was refused', 400)) })
      await late.promise.catch(() => undefined)
    })
    expect(screen.getByRole('heading', { name: 'Result for Haitian Creole' })).toBeInTheDocument()
    expect(screen.queryByText('Hindi was refused')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create draft' })).not.toBeInTheDocument()
    expect(call.mock.calls.map((c) => c[2].langCode)).toEqual(['hi', 'haitian-creole'])
    expect(onCreated).not.toHaveBeenCalled()
  })

  it('drops the answer of a check whose name was changed, or whose language was left and picked again (Git Issue 170)', async () => {
    const { mock } = await render()
    const ready = await mock.api.appContents.createLanguageVersion(APP, CONTENT, { langCode: 'hi', schemaRevision: 2, dryRun: true })
    const language = screen.getByLabelText('Target language')
    const changes = [
      () => userEvent.type(screen.getByLabelText('Name of the new version'), '!'),
      async () => {
        await userEvent.selectOptions(language, 'haitian-creole')
        await userEvent.selectOptions(language, 'hi')
      },
    ]
    for (const change of changes) {
      const late = deferred<LanguageVersionResult>()
      jest.spyOn(mock.api.appContents, 'createLanguageVersion').mockReturnValueOnce(late.promise)
      await userEvent.selectOptions(language, 'hi')
      await check()
      await change()
      await act(async () => {
        late.resolve(ready)
        await late.promise
      })
      expect(screen.queryByRole('heading', { name: /^Result for/ })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Create draft' })).not.toBeInTheDocument()
    }
  })

  it('keeps the language and the name as checked while the draft is being created (Git Issue 170)', async () => {
    const { mock, onCreated } = await render()
    await userEvent.selectOptions(screen.getByLabelText('Target language'), 'hi')
    await check()
    const create = await screen.findByRole('button', { name: 'Create draft' })
    const late = deferred<LanguageVersionResult>()
    jest.spyOn(mock.api.appContents, 'createLanguageVersion').mockReturnValueOnce(late.promise)
    await userEvent.click(create)
    expect(screen.getByText('Creating the draft…')).toBeInTheDocument()
    expect(screen.getByLabelText('Target language')).toBeDisabled()
    expect(screen.getByLabelText('Name of the new version')).toBeDisabled()
    late.reject(new ApiError('The server is busy', 503))
    expect(await screen.findByText('The server is busy')).toBeInTheDocument()
    expect(screen.getByLabelText('Target language')).toBeEnabled()
    expect(screen.getByLabelText('Name of the new version')).toBeEnabled()
    expect(onCreated).not.toHaveBeenCalled()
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
