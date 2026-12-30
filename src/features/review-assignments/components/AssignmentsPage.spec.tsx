import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { createMockApi } from '@/shared/api/mock/createMockApi'
import { SEED_NOW, seedIds } from '@/shared/api/mock/seed'
import { renderSection } from '@/test/renderSection'

import { AssignmentsPage } from './AssignmentsPage'

const ROUTES = [{ path: '/review-assignments', element: <AssignmentsPage /> }]
const EDITOR = '00000000-0000-4000-8000-000000000003'

function open({ role = 'user', query = '' }: { readonly role?: 'admin' | 'user' | 'contributor'; readonly query?: string } = {}) {
  const mock = createMockApi({ signedInAs: role, now: () => new Date(SEED_NOW) })
  return renderSection(ROUTES, { url: `/review-assignments${query}`, role, mock })
}

const titles = () => screen.getAllByRole('rowheader').map((c) => c.textContent)

describe('AssignmentsPage: who reviews what (Git Issue 62, US3)', () => {
  it("opens on the reader's own, with the state in words, the progress and the due date", async () => {
    const { container } = open()
    const row = await screen.findByRole('row', { name: /English letters 1–3/ })
    expect(titles()).toEqual(['English letters 1–3'])
    expect(row).toHaveTextContent('Overdue')
    expect(row).toHaveTextContent('2026-09-28')
    expect(row).toHaveTextContent('1 of 3 done')
    expect(row).toHaveTextContent('editor@curiouslearning.org')
    await waitFor(() => expect(row).toHaveTextContent('English'))
    expect(within(row).getByRole('link', { name: 'English letters 1–3' })).toHaveAttribute('href', `/review-assignments/${seedIds.reviewAssignment}`)
    expect(screen.getByText('Showing 1 of 1')).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it("shows everyone's with what is late first, and filters by state", async () => {
    open()
    await screen.findByRole('row', { name: /English letters/ })
    await userEvent.selectOptions(screen.getByLabelText('Assigned to'), 'everyone')
    await screen.findByRole('row', { name: /English words 1–1/ })
    expect(titles()).toEqual(['English letters 1–3', 'English words 1–1'])
    await userEvent.selectOptions(screen.getByLabelText('State'), 'done')
    await waitFor(() => expect(titles()).toEqual(['English words 1–1']))
    await userEvent.selectOptions(screen.getByLabelText('State'), 'cancelled')
    expect(await screen.findByText('No assignment matches these filters.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    await waitFor(() => expect(titles()).toHaveLength(2))
  })

  it("says when nothing is assigned to the reader and offers everyone's", async () => {
    const mock = createMockApi({ signedInAs: 'admin', now: () => new Date(SEED_NOW) })
    const { items } = await mock.api.reviewAssignments.list({ reviewer: 'me', limit: 50, offset: 0 })
    for (const { id } of items) await mock.api.reviewAssignments.update(id, { reviewerId: EDITOR })
    renderSection(ROUTES, { url: '/review-assignments', role: 'admin', mock })
    expect(await screen.findByText('Nothing is assigned to you.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: "Show everyone's" }))
    await waitFor(() => expect(titles()).toHaveLength(2))
  })

  it('shows a contributor everyone’s without names and without a way to assign', async () => {
    const { container } = open({ role: 'contributor' })
    await screen.findByRole('row', { name: /English letters/ })
    expect(titles()).toHaveLength(2)
    expect(screen.queryByText(/@curiouslearning/)).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Reviewer' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Assigned to')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'New assignment' })).not.toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('goes to the last page there is, and says when the list cannot be read', async () => {
    const { controls } = open({ query: '?assigned=everyone&page=9' })
    await waitFor(() => expect(titles()).toHaveLength(2))
    controls.failNext('Boom')
    await userEvent.selectOptions(screen.getByLabelText('State'), 'open')
    expect(await screen.findByText(/Couldn't load the review assignments: Boom/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again: load the review assignments' }))
    expect(await screen.findByText('No assignment matches these filters.')).toBeInTheDocument()
  })
})
