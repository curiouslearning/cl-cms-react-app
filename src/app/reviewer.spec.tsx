import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { REVIEWER_ROLES } from '@/shared/api'
import { expectNoViolations } from '@/test/a11y'
import * as fx from '@/test/contractFixtures'

import { renderApp, renderHttpApp } from './test/renderApp'

/** Git Issue 61 (US3): a reviewer sees the review page and nothing else; staff never see it. */
describe.each(REVIEWER_ROLES)('signed in as %s', (role) => {
  const label = role === 'asset-reviewer' ? 'Asset reviewer' : 'Game reviewer'

  it('starts on the review page, under a bar that says who they are, with no sidebar and no staff picker', async () => {
    const { router } = renderApp({ url: '/', signedInAs: role })
    expect(await screen.findByRole('heading', { level: 1, name: 'Review' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/review')
    const banner = within(screen.getByRole('banner'))
    expect(banner.getByText(`${role}@curiouslearning.org · ${label}`)).toBeInTheDocument()
    expect(banner.getAllByRole('combobox').map((c) => c.getAttribute('id'))).toHaveLength(1)
    expect(banner.getByRole('combobox', { name: 'Appearance' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Sections' })).not.toBeInTheDocument()
    await screen.findByText(/^No language is assigned/)
    await expectNoViolations()
  })

  it.each(['/users', '/library', '/library/worklist', '/languages/new', '/apps', '/publish', '/tokens', '/nowhere'])('goes to the review page from %s', async (url) => {
    const { router } = renderApp({ url, signedInAs: role })
    expect(await screen.findByRole('heading', { level: 1, name: 'Review' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/review')
  })

  it('asks the API for nothing but the session and the review reads', async () => {
    const session = { ...fx.signedInJson, user: { ...fx.sessionUserJson, role } }
    const { server } = renderHttpApp({
      url: '/',
      routes: { 'GET /api/me': { json: session }, 'GET /api/review/languages': { json: [] } },
    })
    await screen.findByText(/^No language is assigned/)
    expect([...new Set(server.calls.map((c) => c.path))].sort()).toEqual(['/api/me', '/api/review/languages'])
  })

  it('signs out from the bar', async () => {
    const { controls } = renderApp({ url: '/review', signedInAs: role })
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('button', { name: `Sign in as ${role}` })).toBeInTheDocument()
    expect(controls.db.session.user).toBeNull()
  })
})

describe('staff (Git Issue 61, US3)', () => {
  it.each(['admin', 'user', 'contributor'] as const)('sends %s from /review to Home, and offers no link to it', async (role) => {
    const { router } = renderApp({ url: '/review', signedInAs: role })
    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(screen.queryByRole('link', { name: 'Review' })).not.toBeInTheDocument()
  })
})
