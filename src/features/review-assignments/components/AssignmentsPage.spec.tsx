import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { SEED_NOW, seedIds } from '@/shared/api/mock/seed'
import { LocationProbe } from '@/test/providers'
import { renderSection } from '@/test/renderSection'

import { AssignmentPage } from './AssignmentPage'
import { AssignmentsPage } from './AssignmentsPage'

const ROUTES = [
  { path: '/review-assignments', element: <AssignmentsPage /> },
  { path: '/review-assignments/:id', element: <LocationProbe /> },
]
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

describe('New assignment (Git Issue 62, US1)', () => {
  async function openDialog() {
    const view = open()
    await userEvent.click(await screen.findByRole('button', { name: 'New assignment' }))
    const dialog = await screen.findByRole('dialog', { name: 'New assignment' })
    await within(dialog).findByLabelText('Language')
    return { ...view, dialog, form: within(dialog) }
  }
  const fill = async (form: Awaited<ReturnType<typeof openDialog>>['form']) => {
    await userEvent.selectOptions(form.getByLabelText('Language'), 'en')
    await userEvent.selectOptions(form.getByLabelText('Kind of item'), 'grapheme')
    await form.findByText(/There are \d+ letters to choose from/)
    await userEvent.clear(form.getByLabelText('To number'))
    await userEvent.type(form.getByLabelText('To number'), '2')
    await userEvent.selectOptions(form.getByLabelText('Reviewer'), 'admin@curiouslearning.org')
    await userEvent.type(form.getByLabelText('Due date'), '2026-10-15')
  }

  it('counts the items, assigns the range and opens the assignment', async () => {
    const { form, dialog, api } = await openDialog()
    expect(await axe(dialog)).toHaveNoViolations()
    await fill(form)
    const create = jest.spyOn(api.reviewAssignments, 'create')
    await userEvent.click(form.getByRole('button', { name: 'Assign' }))
    await waitFor(() => expect(screen.getByLabelText('Current location')).toHaveTextContent(/^\/review-assignments\/[0-9a-f-]{36}$/))
    expect(create).toHaveBeenCalledWith({
      language: 'en',
      selection: { type: 'grapheme', from: 1, to: 2 },
      checklist: 'text-audio',
      reviewerId: '00000000-0000-4000-8000-000000000001',
      dueOn: '2026-10-15',
    })
    expect(await screen.findByText('Review assigned')).toBeInTheDocument()
  })

  it('puts the focus on the title of the assignment just made, and not on one opened from the list', async () => {
    const mock = createMockApi({ signedInAs: 'user', now: () => new Date(SEED_NOW) })
    const { router } = renderSection([{ path: '/review-assignments', element: <AssignmentsPage /> }, { path: '/review-assignments/:id', element: <AssignmentPage /> }], { url: '/review-assignments', role: 'user', mock })
    await userEvent.click(await screen.findByRole('button', { name: 'New assignment' }))
    const form = within(await screen.findByRole('dialog', { name: 'New assignment' }))
    await form.findByLabelText('Language')
    await fill(form)
    await userEvent.type(form.getByLabelText('Title (optional)'), 'Round 3')
    await userEvent.click(form.getByRole('button', { name: 'Assign' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Round 3' })).toHaveFocus()
    await act(() => router.navigate('/review-assignments'))
    await userEvent.click(await screen.findByRole('link', { name: 'English letters 1–3' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'English letters 1–3' })).not.toHaveFocus()
  })

  it('names what is missing at its field and puts the focus there', async () => {
    const { form } = await openDialog()
    await userEvent.click(form.getByRole('button', { name: 'Assign' }))
    expect(form.getByLabelText('Language')).toHaveAccessibleDescription('Choose a language.')
    expect(form.getByLabelText('Language')).toHaveFocus()
    await fill(form)
    await userEvent.clear(form.getByLabelText('From number'))
    await userEvent.type(form.getByLabelText('From number'), '3')
    await userEvent.click(form.getByRole('button', { name: 'Assign' }))
    expect(form.getByLabelText('To number')).toHaveAccessibleDescription('The range ends before it starts.')
  })

  it.each([
    [1, 'Review assigned. 1 without a recording was left out.'],
    [3, 'Review assigned. 3 without a recording were left out.'],
  ])('says that %i were left out', async (leftOut, said) => {
    const { form, api } = await openDialog()
    const create = api.reviewAssignments.create
    jest.spyOn(api.reviewAssignments, 'create').mockImplementation(async (input) => ({ ...(await create(input)), leftOut }))
    await fill(form)
    await userEvent.click(form.getByRole('button', { name: 'Assign' }))
    expect(await screen.findByText(said)).toBeInTheDocument()
  })

  it('assigns what changed since its review, counted as the library filters it', async () => {
    const { form, api } = await openDialog()
    const count = jest.spyOn(api.library, 'assets')
    await userEvent.selectOptions(form.getByLabelText('Language'), 'en')
    await userEvent.selectOptions(form.getByLabelText('Kind of item'), 'grapheme')
    await userEvent.selectOptions(form.getByLabelText('Review status'), 'Changed since its review')
    await form.findByText(/There is 1 letter to choose from/)
    await userEvent.selectOptions(form.getByLabelText('Reviewer'), 'admin@curiouslearning.org')
    await userEvent.type(form.getByLabelText('Due date'), '2026-10-15')
    expect(count).toHaveBeenCalledWith(expect.objectContaining({ review: 'changed' }))
    const create = jest.spyOn(api.reviewAssignments, 'create')
    await userEvent.click(form.getByRole('button', { name: 'Assign' }))
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ selection: { type: 'grapheme', review: 'changed', from: 1, to: 1 } })))
  })

  it('says when the range has changed items that "Audio only" cannot clear', async () => {
    const { form } = await openDialog()
    const HINT = 'Some of these items changed since their last review. "Audio only" does not clear that: choose "Text and audio" or "Text only".'
    await fill(form)
    await userEvent.selectOptions(form.getByLabelText('What to check'), 'audio')
    const to = form.getByLabelText('To number')
    // The seed's "d", the fourth, changed.
    expect(form.queryByText(HINT)).not.toBeInTheDocument()
    await userEvent.clear(to)
    await userEvent.type(to, '4')
    expect(await form.findByText(HINT)).toBeInTheDocument()
    await userEvent.selectOptions(form.getByLabelText('What to check'), 'text-audio')
    expect(form.queryByText(HINT)).not.toBeInTheDocument()
  })

  it('waits with "Assign" until the items are counted, as the range follows the count', async () => {
    const { form, api } = await openDialog()
    let counted!: (page: Awaited<ReturnType<typeof api.library.assets>>) => void
    jest.spyOn(api.library, 'assets').mockReturnValueOnce(new Promise((done) => (counted = done)))
    await userEvent.selectOptions(form.getByLabelText('Language'), 'en')
    expect(form.getByRole('button', { name: 'Assign' })).toBeDisabled()
    counted({ items: [], total: 812, limit: 1, offset: 0 })
    await waitFor(() => expect(form.getByRole('button', { name: 'Assign' })).toBeEnabled())
    expect(form.getByLabelText('To number')).toHaveValue('500')
  })

  it('takes at most 500 items', async () => {
    const { form, api } = await openDialog()
    await fill(form)
    const create = jest.spyOn(api.reviewAssignments, 'create')
    await userEvent.clear(form.getByLabelText('To number'))
    await userEvent.type(form.getByLabelText('To number'), '501')
    await userEvent.click(form.getByRole('button', { name: 'Assign' }))
    expect(form.getByLabelText('To number')).toHaveAccessibleDescription('One assignment holds at most 500 items.')
    expect(create).not.toHaveBeenCalled()
  })

  it('says at the range when there is nothing to assign', async () => {
    const { form, api } = await openDialog()
    jest.spyOn(api.library, 'assets').mockResolvedValue({ items: [], total: 0, limit: 1, offset: 0 })
    await userEvent.selectOptions(form.getByLabelText('Language'), 'en')
    expect(await form.findByText('There are no words to assign here.')).toBeInTheDocument()
    await userEvent.click(form.getByRole('button', { name: 'Assign' }))
    expect(form.getByLabelText('From number')).toHaveAccessibleDescription('There are no words to assign here.')
  })

  it("shows the API's refusal at its field and keeps what was typed", async () => {
    const { form, api } = await openDialog()
    await fill(form)
    await userEvent.type(form.getByLabelText('Title (optional)'), 'Second round')
    const create = jest.spyOn(api.reviewAssignments, 'create')
    create.mockRejectedValueOnce(new ApiError('Invalid', 400, { details: [{ path: ['reviewerId'], message: 'This person can no longer review' }] }))
    await userEvent.click(form.getByRole('button', { name: 'Assign' }))
    await waitFor(() => expect(form.getByLabelText('Reviewer')).toHaveAccessibleDescription(/This person can no longer review/))
    create.mockRejectedValueOnce(new ApiError('Something else changed', 409))
    await userEvent.click(form.getByRole('button', { name: 'Assign' }))
    expect(await form.findByText("Couldn't assign the review: Something else changed")).toBeInTheDocument()
    expect(form.getByLabelText('Title (optional)')).toHaveValue('Second round')
    expect(form.getByLabelText('Due date')).toHaveValue('2026-10-15')
  })
})
