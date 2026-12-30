import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Group } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderSection } from '@/test/renderSection'

import { GroupsPage } from './GroupsPage'

/** The section's routes as `src/app/routes.tsx` has them. */
const GROUP_ROUTES = [{ path: '/groups', element: <GroupsPage />, children: [{ index: true, element: null }, { path: ':id', element: null }] }]

function open({ role = 'user', url = '/groups', list }: { readonly role?: 'user' | 'contributor'; readonly url?: string; readonly list?: () => Promise<Group[]> } = {}) {
  const mock = createMockApi({ signedInAs: role })
  const staged = list ? { ...mock, api: { ...mock.api, groups: { ...mock.api.groups, list } } } : mock
  return renderSection(GROUP_ROUTES, { url, role, mock: staged })
}

const listPanel = () => screen.findByRole('navigation', { name: 'Groups list' })
const rows = async () => within(await listPanel()).getAllByRole('link')

describe('GroupsPage: the list (Git Issue 65, US1)', () => {
  it('lists every group with its code, what it gets and whether it is closed, and asks to choose one', async () => {
    const { container } = open({ role: 'contributor' })
    const [north, trial] = await rows()
    expect(north).toHaveTextContent('Pilot schools, north')
    expect(north).toHaveTextContent('pilot-north')
    expect(north).toHaveTextContent('Normal content in every language')
    expect(north).not.toHaveTextContent('Closed')
    expect(trial).toHaveTextContent('Reading trial 2025')
    expect(trial).toHaveTextContent('Closed')
    expect(screen.getByText('Choose a group from the list.')).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('says that groups do not reach phones yet, on the list, on a group and when the list fails', async () => {
    const NOTICE = /^Groups don't reach phones yet\./
    const first = open()
    await rows()
    expect(screen.getByRole('note')).toHaveTextContent(NOTICE)
    await userEvent.click(screen.getByRole('link', { name: /Pilot schools, north/ }))
    await screen.findByRole('heading', { level: 2, name: 'Pilot schools, north' })
    expect(screen.getByRole('note')).toHaveTextContent(NOTICE)
    first.unmount()
    open({ list: () => Promise.reject(new ApiError('Boom', 500)) })
    expect(await screen.findByText("Couldn't load the groups: Boom")).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent(NOTICE)
  })

  it('finds a group by name or code, and says when none matches', async () => {
    open()
    await rows()
    const search = screen.getByRole('searchbox', { name: 'Search groups by name or code' })
    await userEvent.type(search, 'reading-20')
    expect((await rows()).map((r) => r.getAttribute('href'))).toEqual(['/groups/91000000-0000-4000-8000-000000000002'])
    // The live region is there before it says anything, so a screen reader reads it out.
    const told = within((await listPanel()).parentElement ?? document.body).getByRole('status')
    expect(told).toBeEmptyDOMElement()
    await userEvent.type(search, 'x')
    expect(told).toHaveTextContent('No group matches "reading-20x".')
    expect(screen.getByText('No group matches "reading-20x".')).toBeInTheDocument()
  })

  it('loads the list again after a failure, and says when there are no groups', async () => {
    let calls = 0
    open({
      list: () => {
        calls += 1
        return calls === 1 ? Promise.reject(new ApiError('Boom', 500)) : Promise.resolve([])
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Try again: load the groups' }))
    expect(await screen.findByText('There are no groups yet.')).toBeInTheDocument()
  })

  // The API answers 400 when the address holds no id and 404 when no group has it.
  it.each(['nope', '91000000-0000-4000-8000-00000000ffff'])('says so when the address names no group (%s), and keeps the list', async (id) => {
    open({ url: `/groups/${id}` })
    expect(await screen.findByText(/^This group doesn't exist\./)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again: load the group' })).not.toBeInTheDocument()
    expect(await rows()).toHaveLength(2)
  })
})

describe('GroupsPage: a new group (Git Issue 65, US1)', () => {
  const openDialog = async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'New group' }))
    return within(await screen.findByRole('dialog', { name: 'New group' }))
  }

  it('makes a group and opens it', async () => {
    const { controls, router } = open()
    const dialog = await openDialog()
    expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations()
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), ' Arm A ')
    await userEvent.type(dialog.getByRole('textbox', { name: 'Code' }), 'arm-a')
    await userEvent.click(dialog.getByRole('button', { name: 'Create group' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Arm A' })).toBeInTheDocument()
    const made = controls.db.groups.find((g) => g.code === 'arm-a')
    expect(router.state.location.pathname).toBe(`/groups/${made?.id ?? ''}`)
    await waitFor(async () => expect(await rows()).toHaveLength(3))
    expect(await screen.findByText('Group created')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Arm A' })).toHaveFocus()
    // Only the group just made: one chosen from the list leaves the focus where it was.
    await userEvent.click(screen.getByRole('link', { name: /Pilot schools, north/ }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Pilot schools, north' })).not.toHaveFocus()
    await userEvent.click(screen.getByRole('link', { name: /Arm A/ }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Arm A' })).not.toHaveFocus()
  })

  it('stays open while the group is made, whatever asks it to close, and can be closed again after a refusal', async () => {
    const { api } = open()
    let refuse!: (reason: Error) => void
    jest.spyOn(api.groups, 'create').mockReturnValueOnce(new Promise<Group>((_done, fail) => (refuse = fail)))
    const dialog = await openDialog()
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), 'Arm A')
    await userEvent.type(dialog.getByRole('textbox', { name: 'Code' }), 'arm-a')
    await userEvent.click(dialog.getByRole('button', { name: 'Create group' }))
    expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    expect(dialog.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('dialog').parentElement ?? document.body)
    expect(screen.getByRole('dialog', { name: 'New group' })).toBeInTheDocument()
    refuse(new ApiError('Boom', 500))
    expect(await dialog.findByRole('alert')).toHaveTextContent("Couldn't create the group: Boom")
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('sends one request when the form is submitted twice', async () => {
    const { api } = open()
    const create = jest.spyOn(api.groups, 'create')
    const dialog = await openDialog()
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), 'Arm A')
    await userEvent.type(dialog.getByRole('textbox', { name: 'Code' }), 'arm-a')
    const form = screen.getByRole('dialog').querySelector('form')
    if (!form) throw new Error('the dialog has a form')
    fireEvent.submit(form)
    fireEvent.submit(form)
    expect(await screen.findByRole('heading', { level: 2, name: 'Arm A' })).toBeInTheDocument()
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('says the code is permanent and that people are not to be named, and checks both fields before sending', async () => {
    const { controls } = open()
    const dialog = await openDialog()
    expect(dialog.getByRole('textbox', { name: 'Code' })).toHaveAccessibleDescription(/can never be changed or used again/)
    expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveAccessibleDescription("Don't enter names, phone numbers or device ids of the people in the group.")
    await userEvent.click(dialog.getByRole('button', { name: 'Create group' }))
    expect(dialog.getByRole('alert')).toHaveTextContent('Give the group a name.')
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), 'Arm A')
    await userEvent.type(dialog.getByRole('textbox', { name: 'Code' }), 'Arm A')
    await userEvent.click(dialog.getByRole('button', { name: 'Create group' }))
    expect(dialog.getByRole('alert')).toHaveTextContent(/^A code is 3 to 32 lower-case letters/)
    expect(controls.db.groups).toHaveLength(2)
  })

  it('refuses a code that is too long instead of cutting it', async () => {
    const { controls } = open()
    const dialog = await openDialog()
    const long = `pilot-${'a'.repeat(30)}`
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), 'Arm A')
    await userEvent.type(dialog.getByRole('textbox', { name: 'Code' }), long)
    expect(dialog.getByRole('textbox', { name: 'Code' })).toHaveValue(long)
    await userEvent.click(dialog.getByRole('button', { name: 'Create group' }))
    expect(dialog.getByRole('alert')).toHaveTextContent(/^A code is 3 to 32 lower-case letters/)
    expect(controls.db.groups).toHaveLength(2)
  })

  it('stays open and says so when the code is taken, by a closed group too', async () => {
    open()
    const dialog = await openDialog()
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), 'Again')
    await userEvent.type(dialog.getByRole('textbox', { name: 'Code' }), 'reading-2025')
    await userEvent.click(dialog.getByRole('button', { name: 'Create group' }))
    expect(await dialog.findByRole('alert')).toHaveTextContent('Another group, open or closed, has the code "reading-2025". Choose another one.')
    expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('Again')
  })

  it('is not offered to a contributor', async () => {
    open({ role: 'contributor' })
    await rows()
    expect(screen.queryByRole('button', { name: 'New group' })).not.toBeInTheDocument()
    expect(screen.getByText('Contributors have read-only access to groups.')).toBeInTheDocument()
  })
})
