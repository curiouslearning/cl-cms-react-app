import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Phoneme } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { PhonemeForm } from './PhonemeForm'
import { renderForm } from './renderForm'

const phoneme = async (mock: ReturnType<typeof createMockApi>): Promise<Phoneme> => {
  const found = (await mock.api.phonemes.list('en')).find((p) => p.label === '/k/')
  if (!found) throw new Error('seed')
  return found
}

describe('PhonemeForm (spec 016, FR-021)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('needs a label, links the error to the field and sends nothing', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.phonemes, 'create')
    renderForm((l, editable) => <PhonemeForm phoneme={null} language={l} editable={editable} onSaved={jest.fn()} />, { mock })
    await userEvent.click(await screen.findByRole('button', { name: 'Create phoneme' }))
    expect(screen.getByLabelText('Label')).toHaveAccessibleDescription('Label is required.')
    expect(screen.getByLabelText('Label')).toHaveAttribute('aria-invalid', 'true')
    expect(create).not.toHaveBeenCalled()
  })

  it('creates with a trimmed label and an optional IPA and reports it to its host', async () => {
    const onCreated = jest.fn()
    const mock = createMockApi({ signedInAs: 'user' })
    renderForm((l, editable) => <PhonemeForm phoneme={null} language={l} editable={editable} onSaved={jest.fn()} onCreated={onCreated} />, { mock })
    await userEvent.type(await screen.findByLabelText('Label'), ' /ʃ/ ')
    await userEvent.type(screen.getByLabelText('IPA'), 'ʃ')
    await userEvent.click(screen.getByRole('button', { name: 'Create phoneme' }))
    expect(await screen.findByText('Phoneme "/ʃ/" created')).toBeInTheDocument()
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ label: '/ʃ/', ipa: 'ʃ' }), true)
    expect(mock.controls.db.phonemes.find((p) => p.label === '/ʃ/')).toMatchObject({ ipa: 'ʃ', languageCode: 'en' })
  })

  it('sends the label and IPA in NFC, and refuses ones over 100 characters (T028)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.phonemes, 'create')
    renderForm((l, editable) => <PhonemeForm phoneme={null} language={l} editable={editable} onSaved={jest.fn()} />, { mock })
    await userEvent.click(await screen.findByLabelText('Label'))
    await userEvent.paste('x'.repeat(101))
    await userEvent.click(screen.getByLabelText('IPA'))
    await userEvent.paste('ə'.repeat(101))
    await userEvent.click(screen.getByRole('button', { name: 'Create phoneme' }))
    expect(screen.getByLabelText('Label')).toHaveAccessibleDescription('Label must be at most 100 characters.')
    expect(screen.getByLabelText('IPA')).toHaveAccessibleDescription('IPA must be at most 100 characters.')
    expect(screen.getByLabelText('IPA')).toHaveAttribute('dir', 'ltr')
    expect(create).not.toHaveBeenCalled()
    await userEvent.clear(screen.getByLabelText('Label'))
    await userEvent.clear(screen.getByLabelText('IPA'))
    await userEvent.click(screen.getByLabelText('Label'))
    await userEvent.paste('/e\u0301/')
    await userEvent.click(screen.getByLabelText('IPA'))
    await userEvent.paste('e\u0301')
    await userEvent.click(screen.getByRole('button', { name: 'Create phoneme' }))
    await screen.findByText(/created/)
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ label: '/\u00e9/', ipa: '\u00e9' }))
  })

  it('creates without an IPA', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    renderForm((l, editable) => <PhonemeForm phoneme={null} language={l} editable={editable} onSaved={jest.fn()} />, { mock })
    await userEvent.type(await screen.findByLabelText('Label'), '/x/')
    await userEvent.click(screen.getByRole('button', { name: 'Create phoneme' }))
    await screen.findByText('Phoneme "/x/" created')
    expect(mock.controls.db.phonemes.find((p) => p.label === '/x/')?.ipa).toBeNull()
  })

  it('saves changes, an empty IPA clears it, and shows the server’s message for a duplicate, keeping what was typed', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const k = await phoneme(mock)
    const onSaved = jest.fn()
    renderForm((l, editable) => <PhonemeForm phoneme={k} language={l} editable={editable} onSaved={onSaved} />, { mock })
    expect(await screen.findByLabelText('Label')).toHaveValue('/k/')
    expect(screen.getByLabelText('IPA')).toHaveValue('k')
    await userEvent.clear(screen.getByLabelText('IPA'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Phoneme saved')).toBeInTheDocument()
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ ipa: null }))
    await userEvent.clear(screen.getByLabelText('Label'))
    await userEvent.type(screen.getByLabelText('Label'), '/a/')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Phoneme "/a/" already exists in this language')
    expect(screen.getByLabelText('Label')).toHaveValue('/a/')
  })

  it('is read-only for a contributor, with a Close button', async () => {
    const onClose = jest.fn()
    const mock = createMockApi({ signedInAs: 'contributor' })
    const k = await phoneme(mock)
    renderForm((l, editable) => <PhonemeForm phoneme={k} language={l} editable={editable} onSaved={jest.fn()} onClose={onClose} />, { mock, role: 'contributor' })
    expect(await screen.findByText('Contributors have read-only access to the library.')).toBeInTheDocument()
    expect(screen.getByLabelText('Label')).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('offers Cancel to editors, takes extra fields and has no accessibility violations', async () => {
    const onClose = jest.fn()
    const view = renderForm((l, editable) => <PhonemeForm phoneme={null} language={l} editable={editable} onSaved={jest.fn()} onClose={onClose} extra={<p>more</p>} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
    expect(screen.getByText('more')).toBeInTheDocument()
    expect(await axe(view.container)).toHaveNoViolations()
  })
})
