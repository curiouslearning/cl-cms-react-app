import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderApp } from '@/app/test/renderApp'
import { ApiError } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderRoute } from '@/test/render'

import { LanguagesPage } from './LanguagesPage'

const render = (role: 'admin' | 'user' | 'contributor') => renderRoute(<LanguagesPage />, { path: '/languages', role })
const row = (code: string) => {
  const cell = screen.getByText(code, { selector: 'code' })
  const tr = cell.closest('tr')
  if (!tr) throw new Error(`no row for ${code}`)
  return within(tr)
}

describe('LanguagesPage (US2)', () => {
  it('lists languages with names, description and game counts', async () => {
    render('user')
    const table = await screen.findByRole('table')
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent)
    expect(headers).toEqual(['Lang code', 'Display name', 'Native name', 'Description', 'In production', 'In development', 'Actions'])
    expect(row('hi').getByText('हिन्दी')).toBeInTheDocument()
    expect(row('hi').getByText('Devanagari script')).toBeInTheDocument()
    const [prod, dev] = row('en')
      .getAllByRole('cell')
      .slice(4, 6)
      .map((c) => c.textContent)
    expect([prod, dev]).toEqual(['3', '3'])
  })

  it('offers add and edit to editors', async () => {
    render('admin')
    await screen.findByRole('table')
    expect(screen.getByRole('link', { name: 'Add language' })).toHaveAttribute('href', '/languages/new')
    expect(screen.getByRole('link', { name: 'Edit sw' })).toHaveAttribute('href', '/languages/sw/edit')
  })

  it('deletes a language without games after confirmation', async () => {
    render('user')
    await screen.findByRole('table')
    await userEvent.click(row('zu').getByRole('button', { name: 'Delete zu' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete language "zu" (Zulu)?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByText('zu', { selector: 'code' })).not.toBeInTheDocument())
    expect(screen.getByText('Language "zu" deleted')).toBeInTheDocument()
  })

  it('keeps the language when the deletion is cancelled', async () => {
    render('user')
    await screen.findByRole('table')
    await userEvent.click(row('zu').getByRole('button', { name: 'Delete zu' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('zu', { selector: 'code' })).toBeInTheDocument()
  })

  it('disables deleting a language that has games and explains why', async () => {
    render('user')
    await screen.findByRole('table')
    const button = row('sw').getByRole('button', { name: 'Delete sw' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute(
      'title',
      'Cannot delete: this language has 2 games (2 production, 0 development). Remove its content first.',
    )
  })

  it('is read-only for contributors', async () => {
    render('contributor')
    await screen.findByRole('table')
    expect(screen.getByText('Contributors have read-only access to languages.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Add language' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Edit/ })).not.toBeInTheDocument()
  })

  it('shows a load failure in place of the table', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const failing = {
      ...api,
      languages: { ...api.languages, listWithCounts: () => Promise.reject(new ApiError('Database unavailable')) },
    }
    renderRoute(<LanguagesPage />, { path: '/languages', api: failing, controls, requireSession: true })
    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})

describe('LanguagesPage and the header\'s language picker (spec 007, T036)', () => {
  beforeEach(() => window.localStorage.clear())
  afterAll(() => window.localStorage.clear())

  const picker = () => screen.findByRole('combobox', { name: 'Language' })
  const deleteZulu = async () => {
    await screen.findByRole('table')
    await userEvent.click(row('zu').getByRole('button', { name: 'Delete zu' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByText('zu', { selector: 'code' })).not.toBeInTheDocument())
  }

  it('drops a deleted language from the picker at once, without a navigation', async () => {
    const { router } = renderApp({ url: '/languages', signedInAs: 'user' })
    expect(within(await picker()).getByRole('option', { name: 'Zulu (zu)' })).toBeInTheDocument()
    await deleteZulu()
    await waitFor(() => expect(screen.queryByRole('option', { name: 'Zulu (zu)' })).not.toBeInTheDocument())
    expect(router.state.location.pathname).toBe('/languages')
  })

  it('falls back to English when the chosen language is deleted', async () => {
    renderApp({ url: '/languages', signedInAs: 'user' })
    await userEvent.selectOptions(await picker(), 'zu')
    await deleteZulu()
    await waitFor(async () => expect(await picker()).toHaveValue('en'))
  })

  it('shows an added or renamed language in the picker', async () => {
    renderApp({ url: '/languages/new', signedInAs: 'user' })
    const card = within(await screen.findByRole('region', { name: 'Add language' }))
    await userEvent.type(card.getByLabelText('Language code'), 'yo')
    await userEvent.type(card.getByLabelText('Display name'), 'Yoruba')
    await userEvent.click(card.getByRole('button', { name: 'Create language' }))
    expect(await within(await picker()).findByRole('option', { name: 'Yoruba (yo)' })).toBeInTheDocument()
  })
})
