import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Sentence } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { renderForm } from './renderForm'
import { SentenceForm } from './SentenceForm'

const sentence = async (mock: ReturnType<typeof createMockApi>): Promise<Sentence> => {
  const found = (await mock.api.sentences.list('en'))[0]
  if (!found) throw new Error('seed')
  return found
}

describe('SentenceForm (spec 016, FR-021)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('needs a text of at most 500 characters and a gloss of at most 500, sending nothing', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.sentences, 'create')
    renderForm((l, editable) => <SentenceForm sentence={null} language={l} editable={editable} onSaved={jest.fn()} />, { mock })
    await userEvent.click(await screen.findByRole('button', { name: 'Create sentence' }))
    expect(screen.getByLabelText('Text')).toHaveAccessibleDescription('Text is required.')
    await userEvent.click(screen.getByLabelText('Text'))
    await userEvent.paste('x'.repeat(501))
    await userEvent.click(screen.getByLabelText('Gloss'))
    await userEvent.paste('y'.repeat(501))
    await userEvent.click(screen.getByRole('button', { name: 'Create sentence' }))
    expect(screen.getByLabelText('Text')).toHaveAccessibleDescription('Text must be at most 500 characters.')
    expect(screen.getByLabelText('Gloss')).toHaveAccessibleDescription('Gloss must be at most 500 characters.')
    expect(create).not.toHaveBeenCalled()
  })

  it('creates with or without a gloss and reports it', async () => {
    const onCreated = jest.fn()
    const mock = createMockApi({ signedInAs: 'user' })
    renderForm((l, editable) => <SentenceForm sentence={null} language={l} editable={editable} onSaved={jest.fn()} onCreated={onCreated} />, { mock })
    await userEvent.type(await screen.findByLabelText('Text'), ' Habari ')
    await userEvent.type(screen.getByLabelText('Gloss'), ' Hello ')
    await userEvent.click(screen.getByRole('button', { name: 'Create sentence' }))
    expect(await screen.findByText('Sentence created')).toBeInTheDocument()
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ text: 'Habari', gloss: 'Hello' }), true)
    expect(mock.controls.db.sentences.find((s) => s.text === 'Habari')?.gloss).toBe('Hello')
  })

  it('saves changes; an emptied gloss is sent as null and clears it', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const first = await sentence(mock)
    const onSaved = jest.fn()
    const update = jest.spyOn(mock.api.sentences, 'update')
    renderForm((l, editable) => <SentenceForm sentence={first} language={l} editable={editable} onSaved={onSaved} />, { mock })
    expect(await screen.findByLabelText('Gloss')).toHaveValue('A short sentence about a cat.')
    await userEvent.clear(screen.getByLabelText('Gloss'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Sentence saved')).toBeInTheDocument()
    expect(update).toHaveBeenCalledWith(first.id, { text: 'The cat sat.', gloss: null })
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ gloss: null }))
  })

  it('shows the server’s message for a duplicate text, keeping what was typed', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    renderForm((l, editable) => <SentenceForm sentence={null} language={l} editable={editable} onSaved={jest.fn()} />, { mock })
    await userEvent.type(await screen.findByLabelText('Text'), 'The cat sat.')
    await userEvent.click(screen.getByRole('button', { name: 'Create sentence' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sentence "The cat sat." already exists in this language')
    expect(screen.getByLabelText('Text')).toHaveValue('The cat sat.')
  })

  it('is read-only for a contributor and has no accessibility violations', async () => {
    const mock = createMockApi({ signedInAs: 'contributor' })
    const first = await sentence(mock)
    const view = renderForm((l, editable) => <SentenceForm sentence={first} language={l} editable={editable} onSaved={jest.fn()} onClose={jest.fn()} />, { mock, role: 'contributor' })
    expect(await screen.findByLabelText('Text')).toBeDisabled()
    expect(await axe(view.container)).toHaveNoViolations()
  })
})
