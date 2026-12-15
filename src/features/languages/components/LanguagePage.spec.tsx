import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'

describe('LanguagePage (spec 024, CLT-214)', () => {
  it('opens from the languages list on the Apps tab (AC1)', async () => {
    const { router } = renderApp({ url: '/languages', signedInAs: 'user' })
    await userEvent.click(await screen.findByRole('link', { name: 'Swahili' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Swahili' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/languages/sw')
    expect(screen.getByRole('tab', { name: 'Apps', selected: true })).toBeInTheDocument()
    expect(await screen.findByRole('list', { name: 'Apps in order' })).toBeInTheDocument()
  })

  it('shows the Details tab with the language and, for editors, a link to the edit form', async () => {
    const { router } = renderApp({ url: '/languages/sw', signedInAs: 'user' })
    await userEvent.click(await screen.findByRole('tab', { name: 'Details' }))
    expect(router.state.location.search).toBe('?tab=details')
    const panel = screen.getByRole('tabpanel', { name: 'Details' })
    const details = within(panel).getByRole('region', { name: 'Details' })
    expect(within(details).getByText('Kiswahili')).toBeInTheDocument()
    expect(within(details).getByText('Left to right')).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: 'Edit language' })).toHaveAttribute('href', '/languages/sw/edit')
  })

  it('opens the Details tab from its link, without the edit link for contributors', async () => {
    renderApp({ url: '/languages/sw?tab=details', signedInAs: 'contributor' })
    expect(await screen.findByRole('tab', { name: 'Details', selected: true })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Details' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Edit language' })).not.toBeInTheDocument()
  })

  it('links back to the languages list', async () => {
    const { router } = renderApp({ url: '/languages/sw', signedInAs: 'user' })
    await userEvent.click(await screen.findByRole('link', { name: 'All languages' }))
    expect(router.state.location.pathname).toBe('/languages')
  })

  it('says "Language not found" for an unknown code', async () => {
    renderApp({ url: '/languages/xx', signedInAs: 'user' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Language not found' })).toBeInTheDocument()
  })

  it('keeps the add and edit forms on their own routes', async () => {
    renderApp({ url: '/languages/sw/edit', signedInAs: 'user' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit language — sw' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Apps' })).not.toBeInTheDocument()
  })

  it('keeps /languages/new on the add form, not a language page', async () => {
    renderApp({ url: '/languages/new', signedInAs: 'user' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Add language' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Apps' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Language not found' })).not.toBeInTheDocument()
  })

  it('has no accessibility violations on either tab', async () => {
    const { container } = renderApp({ url: '/languages/sw', signedInAs: 'user' })
    await screen.findByRole('list', { name: 'Apps in order' })
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click(screen.getByRole('tab', { name: 'Details' }))
    await screen.findByRole('region', { name: 'Details' })
    expect(await axe(container)).toHaveNoViolations()
  })
})
