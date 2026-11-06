import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Syllable } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { renderForm } from './renderForm'
import { SyllableForm } from './SyllableForm'

const syllable = async (mock: ReturnType<typeof createMockApi>): Promise<Syllable> => {
  const found = (await mock.api.syllables.list('en'))[0]
  if (!found) throw new Error('seed')
  return found
}

describe('SyllableForm (spec 016, FR-021)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('needs a text, and refuses one over 100 characters, sending nothing', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.syllables, 'create')
    renderForm((l, editable) => <SyllableForm syllable={null} language={l} editable={editable} onSaved={jest.fn()} />, { mock })
    await userEvent.click(await screen.findByRole('button', { name: 'Create syllable' }))
    expect(screen.getByLabelText('Text')).toHaveAccessibleDescription('Text is required.')
    await userEvent.click(screen.getByLabelText('Text'))
    await userEvent.paste('x'.repeat(101))
    await userEvent.click(screen.getByRole('button', { name: 'Create syllable' }))
    expect(screen.getByLabelText('Text')).toHaveAccessibleDescription('Text must be at most 100 characters.')
    expect(create).not.toHaveBeenCalled()
  })

  it('creates a trimmed syllable in the chosen language and reports it', async () => {
    const onCreated = jest.fn()
    const mock = createMockApi({ signedInAs: 'user' })
    renderForm((l, editable) => <SyllableForm syllable={null} language={l} editable={editable} onSaved={jest.fn()} onCreated={onCreated} />, { mock, language: 'sw' })
    expect(await screen.findByText('Language: Swahili (sw)')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Text'), ' ki ')
    await userEvent.click(screen.getByRole('button', { name: 'Create syllable' }))
    expect(await screen.findByText('Syllable "ki" created')).toBeInTheDocument()
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ text: 'ki', languageCode: 'sw' }), true)
  })

  it('saves a change and shows the server’s message for a duplicate, keeping the text typed', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const first = await syllable(mock)
    const onSaved = jest.fn()
    renderForm((l, editable) => <SyllableForm syllable={first} language={l} editable={editable} onSaved={onSaved} />, { mock })
    await userEvent.clear(await screen.findByLabelText('Text'))
    await userEvent.type(screen.getByLabelText('Text'), 'zz')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Syllable saved')).toBeInTheDocument()
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ text: 'zz' }))
    await userEvent.clear(screen.getByLabelText('Text'))
    await userEvent.type(screen.getByLabelText('Text'), 'do')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Syllable "do" already exists in this language')
    expect(screen.getByLabelText('Text')).toHaveValue('do')
  })

  it('ignores a second submit while one is pending (one action at a time)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.syllables.create
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    const create = jest.spyOn(mock.api.syllables, 'create').mockImplementation(async (input) => {
      await gate
      return real(input)
    })
    renderForm((l, editable) => <SyllableForm syllable={null} language={l} editable={editable} onSaved={jest.fn()} />, { mock })
    await userEvent.type(await screen.findByLabelText('Text'), 'ki')
    await userEvent.click(screen.getByRole('button', { name: 'Create syllable' }))
    await userEvent.click(screen.getByRole('button', { name: 'Create syllable' }))
    expect(screen.getByRole('button', { name: 'Create syllable' })).toHaveAttribute('aria-disabled', 'true')
    release()
    await screen.findByText('Syllable "ki" created')
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('is read-only for a contributor and has no accessibility violations', async () => {
    const mock = createMockApi({ signedInAs: 'contributor' })
    const first = await syllable(mock)
    const view = renderForm((l, editable) => <SyllableForm syllable={first} language={l} editable={editable} onSaved={jest.fn()} onClose={jest.fn()} />, { mock, role: 'contributor' })
    expect(await screen.findByLabelText('Text')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    expect(await axe(view.container)).toHaveNoViolations()
  })
})
