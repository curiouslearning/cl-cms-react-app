import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderApp } from '@/app/test/renderApp'

const form = (name: string) => screen.findByRole('region', { name })

describe('LanguageForm (US2)', () => {
  it('adds a language from /languages/new', async () => {
    const { router } = renderApp({ url: '/languages/new', signedInAs: 'user' })
    const card = within(await form('Add language'))
    expect(card.getByLabelText('Lang code')).toHaveFocus()
    await userEvent.type(card.getByLabelText('Lang code'), ' YO ')
    await userEvent.type(card.getByLabelText('Display name'), 'Yoruba')
    await userEvent.click(card.getByRole('button', { name: 'Add language' }))
    expect(await screen.findByText('yo', { selector: 'code' })).toBeInTheDocument()
    expect(screen.getByText('Language added — it can now receive content uploads')).toBeInTheDocument()
    // The list reloads before the form navigates away, so the new row can show while the URL is still /languages/new.
    await waitFor(() => expect(router.state.location.pathname).toBe('/languages'))
  })

  it('names the missing field and saves nothing', async () => {
    const { controls } = renderApp({ url: '/languages/new', signedInAs: 'user' })
    const card = within(await form('Add language'))
    await userEvent.click(card.getByRole('button', { name: 'Add language' }))
    expect(card.getByRole('alert')).toHaveTextContent('Display name is required')
    await userEvent.type(card.getByLabelText('Display name'), 'Yoruba')
    await userEvent.click(card.getByRole('button', { name: 'Add language' }))
    expect(card.getByRole('alert')).toHaveTextContent('Lang code is required')
    expect(controls.db.languages).toHaveLength(5)
  })

  it('warns that the code is permanent', async () => {
    renderApp({ url: '/languages/new', signedInAs: 'admin' })
    expect(await screen.findByText(/the lang code can NOT be changed in the future/)).toBeInTheDocument()
  })

  it('shows server errors inline', async () => {
    renderApp({ url: '/languages/new', signedInAs: 'user' })
    const card = within(await form('Add language'))
    await userEvent.type(card.getByLabelText('Lang code'), 'en')
    await userEvent.type(card.getByLabelText('Display name'), 'English again')
    await userEvent.click(card.getByRole('button', { name: 'Add language' }))
    expect(await card.findByRole('alert')).toHaveTextContent('Language "en" already exists')
  })

  it('edits names but not the code', async () => {
    renderApp({ url: '/languages', signedInAs: 'user' })
    await userEvent.click(await screen.findByRole('link', { name: 'Edit hi' }))
    const card = within(await form('Edit language — hi'))
    expect(card.getByLabelText('Lang code (not editable)')).toBeDisabled()
    expect(card.getByLabelText('Display name')).toHaveFocus()
    await userEvent.clear(card.getByLabelText('Description'))
    await userEvent.type(card.getByLabelText('Description'), 'North India')
    await userEvent.click(card.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('North India')).toBeInTheDocument()
    expect(screen.getByText('Language updated')).toBeInTheDocument()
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
    expect(screen.queryByLabelText('Lang code')).not.toBeInTheDocument()
  })
})
