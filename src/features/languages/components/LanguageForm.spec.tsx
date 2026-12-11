import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'

const form = (name: string) => screen.findByRole('region', { name })

describe('LanguageForm (US2)', () => {
  it('adds a language from /languages/new', async () => {
    const { router } = renderApp({ url: '/languages/new', signedInAs: 'user' })
    const card = within(await form('Add language'))
    expect(card.getByLabelText('Language code')).toHaveFocus()
    await userEvent.type(card.getByLabelText('Language code'), ' YO ')
    await userEvent.type(card.getByLabelText('Display name'), 'Yoruba')
    await userEvent.click(card.getByRole('button', { name: 'Create language' }))
    expect(await screen.findByText('Language created (in setup)')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/languages'))
    // Back on the list, which loads afresh and shows the new row.
    expect(await screen.findByText('yo', { selector: 'code' })).toBeInTheDocument()
  })

  it('names the missing field and saves nothing', async () => {
    const { controls } = renderApp({ url: '/languages/new', signedInAs: 'user' })
    const card = within(await form('Add language'))
    await userEvent.click(card.getByRole('button', { name: 'Create language' }))
    expect(card.getByRole('alert')).toHaveTextContent('Display name is required')
    await userEvent.type(card.getByLabelText('Display name'), 'Yoruba')
    await userEvent.click(card.getByRole('button', { name: 'Create language' }))
    expect(card.getByRole('alert')).toHaveTextContent('Language code is required')
    expect(controls.db.languages).toHaveLength(6)
  })

  it('says the code cannot be changed after creation, as the code field\'s description', async () => {
    renderApp({ url: '/languages/new', signedInAs: 'admin' })
    const card = within(await form('Add language'))
    expect(card.getByLabelText('Language code')).toHaveAccessibleDescription('Cannot be changed after creation')
  })

  it('offers Script (Latin, Bengali, Arabic) and Direction (LTR, RTL) with the defaults, and an unchecked seed box', async () => {
    renderApp({ url: '/languages/new', signedInAs: 'user' })
    const card = within(await form('Add language'))
    const script = card.getByLabelText('Script')
    expect(script).toHaveValue('Latin')
    expect(within(script).getAllByRole('option').map((o) => o.textContent)).toEqual(['Latin', 'Bengali', 'Arabic'])
    const direction = card.getByLabelText('Direction')
    expect(direction).toHaveValue('ltr')
    expect(within(direction).getAllByRole('option').map((o) => o.textContent)).toEqual(['LTR', 'RTL'])
    expect(card.getByRole('checkbox', { name: 'Seed asset lists from the English template' })).not.toBeChecked()
  })

  it('creates the language as set up with the chosen script and direction, without seeding unless asked', async () => {
    const { controls, api } = renderApp({ url: '/languages/new', signedInAs: 'user' })
    const seed = jest.spyOn(api.languages, 'seedFromTemplate')
    const card = within(await form('Add language'))
    await userEvent.type(card.getByLabelText('Language code'), 'ur')
    await userEvent.type(card.getByLabelText('Display name'), 'Urdu')
    await userEvent.selectOptions(card.getByLabelText('Script'), 'Arabic')
    await userEvent.selectOptions(card.getByLabelText('Direction'), 'RTL')
    await userEvent.click(card.getByRole('button', { name: 'Create language' }))
    expect(await screen.findByText('Language created (in setup)')).toBeInTheDocument()
    expect(controls.db.languages.find((l) => l.code === 'ur')).toMatchObject({ status: 'draft', script: 'Arabic', direction: 'rtl' })
    expect(seed).not.toHaveBeenCalled()
  })

  it('seeds from the English template right after a successful create and reports the created counts', async () => {
    const { controls } = renderApp({ url: '/languages/new', signedInAs: 'user' })
    const card = within(await form('Add language'))
    await userEvent.type(card.getByLabelText('Language code'), 'yo')
    await userEvent.type(card.getByLabelText('Display name'), 'Yoruba')
    await userEvent.click(card.getByRole('checkbox', { name: 'Seed asset lists from the English template' }))
    await userEvent.click(card.getByRole('button', { name: 'Create language' }))
    const english = controls.db.words.filter((w) => w.languageCode === 'en').length
    const sentences = controls.db.sentences.filter((s) => s.languageCode === 'en').length
    expect(
      await screen.findByText(`Language created (in setup). Seeded ${String(english)} words and ${String(sentences)} sentences from the English template`),
    ).toBeInTheDocument()
    expect(controls.db.words.filter((w) => w.languageCode === 'yo')).toHaveLength(english)
  })

  it('keeps the created language and reports a failed seed, pointing at the row action', async () => {
    const { controls, api, router } = renderApp({ url: '/languages/new', signedInAs: 'user' })
    jest.spyOn(api.languages, 'seedFromTemplate').mockRejectedValue(new Error('Boom'))
    const card = within(await form('Add language'))
    await userEvent.type(card.getByLabelText('Language code'), 'yo')
    await userEvent.type(card.getByLabelText('Display name'), 'Yoruba')
    await userEvent.click(card.getByRole('checkbox', { name: 'Seed asset lists from the English template' }))
    await userEvent.click(card.getByRole('button', { name: 'Create language' }))
    expect(await screen.findByText(/seeding from the English template failed: Boom/)).toHaveTextContent('Use "Seed from template" on its row')
    expect(controls.db.languages.some((l) => l.code === 'yo')).toBe(true)
    await waitFor(() => expect(router.state.location.pathname).toBe('/languages'))
  })

  it('shows server errors inline', async () => {
    renderApp({ url: '/languages/new', signedInAs: 'user' })
    const card = within(await form('Add language'))
    await userEvent.type(card.getByLabelText('Language code'), 'en')
    await userEvent.type(card.getByLabelText('Display name'), 'English again')
    await userEvent.click(card.getByRole('button', { name: 'Create language' }))
    expect(await card.findByRole('alert')).toHaveTextContent('Language "en" already exists')
  })

  it('edits names but not the code', async () => {
    const { controls } = renderApp({ url: '/languages', signedInAs: 'user' })
    await userEvent.click(await screen.findByRole('link', { name: 'Edit hi' }))
    const card = within(await form('Edit language — hi'))
    expect(card.getByLabelText('Language code')).toBeDisabled()
    expect(card.queryByRole('checkbox', { name: 'Seed asset lists from the English template' })).not.toBeInTheDocument()
    expect(card.getByLabelText('Display name')).toHaveFocus()
    await userEvent.clear(card.getByLabelText('Description'))
    await userEvent.type(card.getByLabelText('Description'), 'North India')
    await userEvent.click(card.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Language updated')).toBeInTheDocument()
    expect(controls.db.languages.find((l) => l.code === 'hi')?.description).toBe('North India')
  })

  it('saves a changed script and direction when editing', async () => {
    const { controls } = renderApp({ url: '/languages/sw/edit', signedInAs: 'user' })
    const card = within(await form('Edit language — sw'))
    expect(card.getByLabelText('Script')).toHaveValue('Latin')
    await userEvent.selectOptions(card.getByLabelText('Script'), 'Arabic')
    await userEvent.selectOptions(card.getByLabelText('Direction'), 'RTL')
    await userEvent.click(card.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Language updated')).toBeInTheDocument()
    expect(controls.db.languages.find((l) => l.code === 'sw')).toMatchObject({ script: 'Arabic', direction: 'rtl' })
  })

  it('has no accessibility violations on the add and the edit form', async () => {
    const first = renderApp({ url: '/languages/new', signedInAs: 'user' })
    await form('Add language')
    expect(await axe(first.container)).toHaveNoViolations()
    first.unmount()
    const second = renderApp({ url: '/languages/sw/edit', signedInAs: 'user' })
    await form('Edit language — sw')
    expect(await axe(second.container)).toHaveNoViolations()
  })

  it('reopens the edit form on reload of its address', async () => {
    renderApp({ url: '/languages/sw/edit', signedInAs: 'user' })
    const card = within(await form('Edit language — sw'))
    expect(card.getByLabelText('Display name')).toHaveValue('Swahili')
    expect(card.getByLabelText('Native name')).toHaveValue('Kiswahili')
  })

  it('says when the language does not exist', async () => {
    renderApp({ url: '/languages/xx/edit', signedInAs: 'user' })
    expect(await screen.findByRole('heading', { name: 'Language not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to languages' })).toHaveAttribute('href', '/languages')
  })

  it('cancels back to the list', async () => {
    const { router } = renderApp({ url: '/languages/new', signedInAs: 'user' })
    await userEvent.click(within(await form('Add language')).getByRole('link', { name: 'Cancel' }))
    expect(router.state.location.pathname).toBe('/languages')
    expect(screen.queryByRole('region', { name: 'Add language' })).not.toBeInTheDocument()
  })

  it('refuses the form to contributors', async () => {
    renderApp({ url: '/languages/new', signedInAs: 'contributor' })
    expect(await screen.findByRole('heading', { name: 'Not authorized' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Language code')).not.toBeInTheDocument()
  })

  it.each(['/languages/new', '/languages/sw/edit'])('gives a contributor on %s "Not authorized" as the only page heading, without the list (spec 077, US3)', async (url) => {
    renderApp({ url, signedInAs: 'contributor' })
    expect(await screen.findByRole('heading', { name: 'Not authorized' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Not authorized'])
    expect(screen.queryByRole('region', { name: 'Supported languages' })).not.toBeInTheDocument()
  })

  it('is a page of its own: "Add language" is the only page heading and the list is not shown (spec 077, US3)', async () => {
    renderApp({ url: '/languages/new', signedInAs: 'user' })
    await form('Add language')
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Add language'])
    expect(screen.queryByRole('region', { name: 'Supported languages' })).not.toBeInTheDocument()
  })

  it('heads the edit page "Edit language — <code>" (spec 077, US3)', async () => {
    renderApp({ url: '/languages/sw/edit', signedInAs: 'user' })
    await form('Edit language — sw')
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Edit language — sw'])
  })

  it('returns to the language\'s page when opened from it, on Cancel and on save (spec 077, US3)', async () => {
    const { router } = renderApp({ url: '/languages/sw', signedInAs: 'user' })
    await userEvent.click(await screen.findByRole('tab', { name: 'Details' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Edit language' }))
    await userEvent.click(within(await form('Edit language — sw')).getByRole('link', { name: 'Cancel' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/languages/sw'))
    await userEvent.click(await screen.findByRole('tab', { name: 'Details' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Edit language' }))
    await userEvent.click(within(await form('Edit language — sw')).getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Language updated')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/languages/sw'))
  })

  it('returns to the list after saving an edit opened from the list (spec 077, US3)', async () => {
    const { router } = renderApp({ url: '/languages', signedInAs: 'user' })
    await userEvent.click(await screen.findByRole('link', { name: 'Edit hi' }))
    await userEvent.click(within(await form('Edit language — hi')).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/languages'))
    expect(await screen.findByRole('region', { name: 'Supported languages' })).toBeInTheDocument()
  })
})
