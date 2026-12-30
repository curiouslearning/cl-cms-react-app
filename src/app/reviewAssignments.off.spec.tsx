import { screen, waitFor, within } from '@testing-library/react'

import { seedIds } from '@/shared/api/mock/seed'
import { expectNoViolations } from '@/test/a11y'
import * as fx from '@/test/contractFixtures'

import { renderApp, renderHttpApp } from './test/renderApp'

const PAGES = ['/review-assignments', '/review-assignments?assigned=everyone', `/review-assignments/${seedIds.reviewAssignment}`]
const crumbs = () => within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getAllByRole('listitem').map((c) => c.textContent)
const link = () => within(screen.getByRole('navigation', { name: 'Sections' })).queryByRole('link', { name: 'Review assignments' })

/** Git Issue 62 (R-65): until the server's REVIEWERS_ENABLED is on, nobody has the review assignments. */
describe('where review assignments are off', () => {
  it.each(['admin', 'user', 'contributor'] as const)('has no menu item for a %s, and an address of one is not found', async (role) => {
    for (const url of PAGES) {
      const { unmount } = renderApp({ url, beforeRender: ({ db, signInAs }) => {
        db.reviewersEnabled = false
        signInAs(role)
      } })
      expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(/^Not found$/)
      expect(screen.getByText('There is no CMS page at this address.')).toBeInTheDocument()
      expect(crumbs()).toEqual(['Not found'])
      expect(link()).not.toBeInTheDocument()
      if (url === PAGES[0]) await expectNoViolations()
      unmount()
    }
  })

  it('takes an API from before the permission as off, and asks it for no assignment', async () => {
    const { canUseReviewAssignments: _none, ...permissions } = fx.sessionUserJson.permissions
    const { server } = renderHttpApp({
      url: '/review-assignments',
      routes: { 'GET /api/me': { json: { ...fx.signedInJson, user: { ...fx.sessionUserJson, permissions } } }, 'GET /api/languages': { json: [] } },
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument()
    expect(link()).not.toBeInTheDocument()
    expect(server.calls.filter((c) => c.path.startsWith('/api/review-assignments'))).toEqual([])
  })

  it('has both where they are on', async () => {
    renderApp({ url: '/review-assignments', signedInAs: 'contributor' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Review assignments' })).toBeInTheDocument()
    expect(link()).toHaveAttribute('aria-current', 'page')
    await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())
  })
})
