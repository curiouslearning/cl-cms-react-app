import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp, renderAppWithApi } from '@/app/test/renderApp'
import { ApiError } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

const region = (name: string) => screen.findByRole('region', { name }).then((el) => within(el))
const rowOf = (email: string) => within(screen.getByRole('cell', { name: email }).closest('tr') ?? document.body)

describe('UsersPage (US8)', () => {
  it('lists allowed users with role, note and who added them', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    const users = await region('All users')
    await users.findByRole('table')
    const reviewer = rowOf('reviewer@partner.org')
    expect(reviewer.getByRole('combobox', { name: 'Role of reviewer@partner.org' })).toHaveValue('user')
    expect(reviewer.getByText('Reviewer')).toBeInTheDocument()
    expect(reviewer.getByText('admin@curiouslearning.org')).toBeInTheDocument()
  })

  it('shows the columns Email, Status, Role, Note, Added by and the actions', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    const users = await region('All users')
    await users.findByRole('table')
    expect(users.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Email', 'Status', 'Role', 'Note', 'Added by', 'Actions'])
  })

  it('adds a user, and asks for an email first', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    const add = await region('Add user')
    await userEvent.click(add.getByRole('button', { name: 'Add user' }))
    expect(screen.getByText('Enter email')).toBeInTheDocument()
    await userEvent.type(add.getByLabelText('Email'), 'new@partner.org')
    await userEvent.type(add.getByLabelText('Note'), 'Translator')
    await userEvent.selectOptions(add.getByLabelText('Permission level'), 'Contributor — upload only, read-only elsewhere')
    await userEvent.click(add.getByRole('button', { name: 'Add user' }))
    expect(await screen.findByRole('cell', { name: 'new@partner.org' })).toBeInTheDocument()
    expect(controls.db.users.find((u) => u.email === 'new@partner.org')).toMatchObject({ role: 'contributor', note: 'Translator' })
    // The form is empty again, so the next person doesn't get this one's note and level.
    expect(add.getByLabelText('Email')).toHaveValue('')
    expect(add.getByLabelText('Note')).toHaveValue('')
    expect(add.getByLabelText('Permission level')).toHaveValue('user')
  })

  it('offers no role change or deactivation on the signed-in admin\'s own row (the API refuses both)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    // The admin's email is also in the "Added by" column: their own row is the one it starts.
    const ownRow = screen.getAllByRole('row').find((row) => row.querySelector('td')?.textContent === 'admin@curiouslearning.org')
    if (!ownRow) throw new Error('no row for the signed-in admin')
    const own = within(ownRow)
    expect(own.queryByRole('combobox')).not.toBeInTheDocument()
    expect(own.queryByRole('button')).not.toBeInTheDocument()
    expect(own.getByRole('cell', { name: 'Admin' })).toBeInTheDocument()
    expect(own.getByText('You')).toBeInTheDocument()
    // Everyone else's row keeps its controls.
    expect(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' })).toBeInTheDocument()
  })

  it('changes a role', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    await userEvent.selectOptions(rowOf('reviewer@partner.org').getByRole('combobox', { name: /Role of/ }), 'contributor')
    expect(await screen.findByText('Role updated')).toBeInTheDocument()
    expect(controls.db.users.find((u) => u.email === 'reviewer@partner.org')).toMatchObject({ role: 'contributor' })
  })

  it('puts the previous value back when saving fails', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    controls.failNext('Database is read-only')
    const role = rowOf('reviewer@partner.org').getByRole('combobox', { name: /Role of/ })
    await userEvent.selectOptions(role, 'admin')
    expect(await screen.findByText('Database is read-only')).toBeInTheDocument()
    await waitFor(() => expect(role).toHaveValue('user'))
  })

  it('deactivates a user after confirmation (spec 047, US1)', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    await userEvent.click(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Deactivate user "reviewer@partner.org"?' })
    expect(dialog).toHaveTextContent('They will no longer be able to sign in. Adding the email again brings back the same account.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Deactivate' }))
    // The toast, in the page's one live region (a row's status chip says "Deactivated" too).
    expect(await within(screen.getByRole('status')).findByText('Deactivated')).toBeInTheDocument()
    // The user stays listed (Git Issue 117), now deactivated, with Reactivate in place of Deactivate.
    expect(await rowOf('reviewer@partner.org').findByRole('button', { name: 'Reactivate reviewer@partner.org' })).toBeInTheDocument()
    expect(rowOf('reviewer@partner.org').getByText('Deactivated')).toBeInTheDocument()
    expect(controls.db.users.some((u) => u.email === 'reviewer@partner.org')).toBe(false)
  })

  it('returns focus to the row\'s action once a user is deactivated (the row stays) (Git Issue 117, review)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    await userEvent.click(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))
    const reactivate = await rowOf('reviewer@partner.org').findByRole('button', { name: 'Reactivate reviewer@partner.org' })
    await waitFor(() => expect(reactivate).toHaveFocus())
  })

  it('moves focus to the row\'s action once only: a later failed load and "Try again" leave it alone (Git Issue 117, second review)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    renderAppWithApi(api, { url: '/users' })
    await (await region('All users')).findByRole('table')
    await userEvent.click(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    const reactivate = await rowOf('reviewer@partner.org').findByRole('button', { name: 'Reactivate reviewer@partner.org' })
    await waitFor(() => expect(reactivate).toHaveFocus())
    // Adding a user reloads the list, which fails this time; "Try again" then loads it.
    jest.spyOn(api.users, 'list').mockRejectedValueOnce(new Error('Users are unavailable'))
    const add = await region('Add user')
    await userEvent.type(add.getByLabelText('Email'), 'new@partner.org')
    await userEvent.click(add.getByRole('button', { name: 'Add user' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Try again loading the users' }))
    const again = await rowOf('reviewer@partner.org').findByRole('button', { name: 'Reactivate reviewer@partner.org' })
    await screen.findByRole('cell', { name: 'new@partner.org' })
    expect(again).not.toHaveFocus()
  })

  it('leaves focus where the user moved it while the list was reloading (Git Issue 117, second review)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    renderAppWithApi(api, { url: '/users' })
    await (await region('All users')).findByRole('table')
    const original = api.users.list
    let release: () => void = () => undefined
    jest.spyOn(api.users, 'list').mockImplementationOnce(() => new Promise((resolve) => (release = () => resolve(original()))))
    await userEvent.click(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    // The list is slow to answer: meanwhile the admin starts typing the next email.
    const email = (await region('Add user')).getByLabelText('Email')
    await userEvent.type(email, 'next@partner.org')
    release()
    await rowOf('reviewer@partner.org').findByRole('button', { name: 'Reactivate reviewer@partner.org' })
    expect(email).toHaveFocus()
  })

  it.each(['Deactivate reviewer@partner.org', 'Reactivate former@partner.org'])(
    'sends nothing and returns focus to "%s" when its confirmation is cancelled (Git Issue 117, review)',
    async (name) => {
      const { api } = createMockApi({ signedInAs: 'admin' })
      const add = jest.spyOn(api.users, 'add')
      const remove = jest.spyOn(api.users, 'remove')
      renderAppWithApi(api, { url: '/users' })
      await (await region('All users')).findByRole('table')
      const button = screen.getByRole('button', { name })
      await userEvent.click(button)
      await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
      await waitFor(() => expect(button).toHaveFocus())
      expect(add).not.toHaveBeenCalled()
      expect(remove).not.toHaveBeenCalled()
    },
  )

  it('lists deactivated users with their status in words and when, and their role as text (Git Issue 117, US1)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    const former = rowOf('former@partner.org')
    expect(former.getByText('Deactivated')).toBeInTheDocument()
    expect(former.getByRole('time')).toHaveAttribute('datetime', expect.stringMatching(/^2026-/))
    expect(former.queryByRole('combobox')).not.toBeInTheDocument()
    expect(former.getByRole('cell', { name: 'User' })).toBeInTheDocument()
    expect(former.queryByRole('button', { name: /^Deactivate/ })).not.toBeInTheDocument()
    expect(rowOf('reviewer@partner.org').getByText('Active')).toBeInTheDocument()
    expect(rowOf('reviewer@partner.org').queryByRole('time')).not.toBeInTheDocument()
  })

  it('shows no time on a deactivated row whose deactivation time is unknown (Git Issue 117, review)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const original = api.users.list
    jest.spyOn(api.users, 'list').mockImplementation(async () =>
      (await original()).map((u) => (u.email === 'former@partner.org' ? { ...u, deactivatedAt: null } : u)),
    )
    renderAppWithApi(api, { url: '/users' })
    await (await region('All users')).findByRole('table')
    const former = rowOf('former@partner.org')
    expect(former.getByText('Deactivated')).toBeInTheDocument()
    expect(former.queryByRole('time')).not.toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'former@partner.org' }).closest('tr')?.querySelector('time')).toBeNull()
  })

  it('reactivates a deactivated user from the row, with the same account, role and note (Git Issue 117, US2)', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    await userEvent.click(rowOf('former@partner.org').getByRole('button', { name: 'Reactivate former@partner.org' }))
    // George's decision (16 Dec 2026): Reactivate always asks first, naming the user and the role it restores.
    const dialog = await screen.findByRole('alertdialog', { name: 'Reactivate user "former@partner.org"?' })
    expect(dialog).toHaveTextContent('They will be able to sign in again as User.')
    expect(controls.db.users.some((u) => u.email === 'former@partner.org')).toBe(false)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reactivate' }))
    expect(await within(screen.getByRole('status')).findByText('Reactivated')).toBeInTheDocument()
    expect(await rowOf('former@partner.org').findByText('Active')).toBeInTheDocument()
    expect(rowOf('former@partner.org').getByRole('combobox', { name: 'Role of former@partner.org' })).toHaveValue('user')
    expect(controls.db.users.find((u) => u.email === 'former@partner.org')).toMatchObject({
      id: '00000000-0000-4000-8000-000000000005',
      role: 'user',
      note: 'Former reviewer',
      status: 'active',
    })
    // Focus goes back to the row's action, now Deactivate.
    await waitFor(() => expect(rowOf('former@partner.org').getByRole('button', { name: 'Deactivate former@partner.org' })).toHaveFocus())
  })

  it('sends one reactivation at a time, and keeps the row deactivated when it fails (Git Issue 117, US2)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    let fail: (e: Error) => void = () => undefined
    const add = jest.spyOn(api.users, 'add').mockImplementation(() => new Promise<void>((_, reject) => (fail = reject)))
    renderAppWithApi(api, { url: '/users' })
    await (await region('All users')).findByRole('table')
    await userEvent.click(rowOf('former@partner.org').getByRole('button', { name: 'Reactivate former@partner.org' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Reactivate' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    const busy = rowOf('former@partner.org').getByRole('button', { name: 'Reactivating former@partner.org' })
    expect(busy).toHaveAttribute('aria-disabled', 'true')
    expect(busy).toHaveTextContent('Reactivating…')
    const other = rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' })
    expect(other).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(busy)
    await userEvent.click(other)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(add).toHaveBeenCalledTimes(1)
    expect(add).toHaveBeenCalledWith({ email: 'former@partner.org', note: 'Former reviewer', role: 'user' })
    fail(new Error('The server is busy'))
    expect(await screen.findByText('The server is busy')).toBeInTheDocument()
    expect(rowOf('former@partner.org').getByText('Deactivated')).toBeInTheDocument()
    expect(rowOf('former@partner.org').getByRole('button', { name: 'Reactivate former@partner.org' })).not.toHaveAttribute('aria-disabled')
  })

  it('sends nothing more until the list has reloaded after a reactivation (Git Issue 117, review)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    renderAppWithApi(api, { url: '/users' })
    await (await region('All users')).findByRole('table')
    const original = api.users.list
    let release: () => void = () => undefined
    const list = jest.spyOn(api.users, 'list').mockImplementationOnce(() => new Promise((resolve) => (release = () => resolve(original()))))
    const add = jest.spyOn(api.users, 'add')
    await userEvent.click(rowOf('former@partner.org').getByRole('button', { name: 'Reactivate former@partner.org' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Reactivate' }))
    await waitFor(() => expect(list).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    // The add has answered but the list has not: the row still reads "Deactivated", every row action is aria-disabled,
    // and pressing again sends nothing.
    const pressed = rowOf('former@partner.org').getByRole('button', { name: /^Reactivat/ })
    const other = rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' })
    expect(pressed).toHaveAttribute('aria-disabled', 'true')
    expect(other).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(pressed)
    await userEvent.click(other)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(add).toHaveBeenCalledTimes(1)
    release()
    expect(await rowOf('former@partner.org').findByText('Active')).toBeInTheDocument()
  })

  it('sends nothing more until the list has reloaded after a deactivation (Git Issue 117, review)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    renderAppWithApi(api, { url: '/users' })
    await (await region('All users')).findByRole('table')
    const original = api.users.list
    let release: () => void = () => undefined
    const list = jest.spyOn(api.users, 'list').mockImplementationOnce(() => new Promise((resolve) => (release = () => resolve(original()))))
    const remove = jest.spyOn(api.users, 'remove')
    await userEvent.click(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))
    await waitFor(() => expect(list).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    // The row is still listed as active until the list answers: its button is aria-disabled, and pressing it again
    // neither asks nor sends.
    const pressed = rowOf('reviewer@partner.org').getByRole('button', { name: /^Deactivat/ })
    expect(pressed).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(pressed)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(remove).toHaveBeenCalledTimes(1)
    release()
    expect(await rowOf('reviewer@partner.org').findByRole('button', { name: 'Reactivate reviewer@partner.org' })).toBeInTheDocument()
  })

  it('refreshes the list when the user was already reactivated elsewhere (409), so the row is not a dead end (Git Issue 117, review)', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    // Another admin reactivates the user after this page loaded.
    const former = controls.db.removedUsers.find((u) => u.email === 'former@partner.org')
    if (!former) throw new Error('no deactivated user in the seed')
    controls.db.removedUsers = controls.db.removedUsers.filter((u) => u !== former)
    controls.db.users = [...controls.db.users, { ...former, status: 'active', deactivatedAt: null }]
    await userEvent.click(rowOf('former@partner.org').getByRole('button', { name: 'Reactivate former@partner.org' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Reactivate' }))
    expect(await screen.findByText('former@partner.org is already on the allowlist')).toBeInTheDocument()
    const deactivate = await rowOf('former@partner.org').findByRole('button', { name: 'Deactivate former@partner.org' })
    expect(rowOf('former@partner.org').getByText('Active')).toBeInTheDocument()
    // The row offers the action that fits, with focus on it, and the actions are usable again.
    await waitFor(() => expect(deactivate).toHaveFocus())
    expect(deactivate).not.toHaveAttribute('aria-disabled')
    expect(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' })).not.toHaveAttribute('aria-disabled')
  })

  it('refreshes the list when the user was already deactivated elsewhere (404), so the row is not a dead end (Git Issue 117, review)', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    // Another admin deactivates the user after this page loaded.
    const reviewer = controls.db.users.find((u) => u.email === 'reviewer@partner.org')
    if (!reviewer) throw new Error('no reviewer in the seed')
    controls.db.users = controls.db.users.filter((u) => u !== reviewer)
    controls.db.removedUsers = [...controls.db.removedUsers, { ...reviewer, status: 'deactivated', deactivatedAt: '2026-12-01T10:00:00.000Z' }]
    await userEvent.click(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))
    expect(await screen.findByText('User not found')).toBeInTheDocument()
    const reactivate = await rowOf('reviewer@partner.org').findByRole('button', { name: 'Reactivate reviewer@partner.org' })
    expect(rowOf('reviewer@partner.org').getByText('Deactivated')).toBeInTheDocument()
    await waitFor(() => expect(reactivate).toHaveFocus())
    expect(reactivate).not.toHaveAttribute('aria-disabled')
    expect(rowOf('editor@curiouslearning.org').getByRole('button', { name: 'Deactivate editor@curiouslearning.org' })).not.toHaveAttribute('aria-disabled')
  })

  it('does not reload the list after any other failure: the row stays as it was (Git Issue 117, review)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    renderAppWithApi(api, { url: '/users' })
    await (await region('All users')).findByRole('table')
    const list = jest.spyOn(api.users, 'list')
    jest.spyOn(api.users, 'remove').mockRejectedValueOnce(new Error('The server is busy'))
    await userEvent.click(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))
    expect(await screen.findByText('The server is busy')).toBeInTheDocument()
    expect(list).not.toHaveBeenCalled()
    expect(rowOf('reviewer@partner.org').getByText('Active')).toBeInTheDocument()
  })

  it.each([
    ['Reactivate former@partner.org', 'Reactivate', 'add', 404],
    ['Deactivate reviewer@partner.org', 'Deactivate', 'remove', 409],
  ] as const)('does not reload the list when "%s" answers the other action\'s stale status (Git Issue 117, second review)', async (name, confirmLabel, method, status) => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    renderAppWithApi(api, { url: '/users' })
    await (await region('All users')).findByRole('table')
    const list = jest.spyOn(api.users, 'list')
    jest.spyOn(api.users, method).mockRejectedValueOnce(new ApiError('Not what this action expects', status))
    await userEvent.click(screen.getByRole('button', { name }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: confirmLabel }))
    expect(await screen.findByText('Not what this action expects')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name })).not.toHaveAttribute('aria-disabled'))
    expect(list).not.toHaveBeenCalled()
  })

  it('has no accessibility violations with active and deactivated users listed (Git Issue 117)', async () => {
    const { container } = renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('has no accessibility violations with the Reactivate confirmation open (Git Issue 117, review)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    await userEvent.click(rowOf('former@partner.org').getByRole('button', { name: 'Reactivate former@partner.org' }))
    await screen.findByRole('alertdialog', { name: 'Reactivate user "former@partner.org"?' })
    expect(await axe(document.body)).toHaveNoViolations()
  })

  it('sends one add while one is in flight, however often "Add user" is pressed', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    let finish: () => void = () => undefined
    const add = jest.spyOn(api.users, 'add').mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)))
    renderAppWithApi(api, { url: '/users' })
    const card = await region('Add user')
    await userEvent.type(card.getByLabelText('Email'), 'new@partner.org')
    const button = card.getByRole('button', { name: 'Add user' })
    await userEvent.click(button)
    expect(button).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(button)
    expect(add).toHaveBeenCalledTimes(1)
    expect(button).toHaveFocus()
    finish()
    expect(await screen.findByText('User added')).toBeInTheDocument()
  })

  it('does not ask again or send a second deactivation while one is in flight', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    let finish: () => void = () => undefined
    const remove = jest.spyOn(api.users, 'remove').mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)))
    renderAppWithApi(api, { url: '/users' })
    await (await region('All users')).findByRole('table')
    const button = rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' })
    await userEvent.click(button)
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    // The busy row says so, and every other row's Deactivate is aria-disabled until the answer.
    expect(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivating reviewer@partner.org' })).toHaveAttribute('aria-disabled', 'true')
    expect(rowOf('editor@curiouslearning.org').getByRole('button', { name: 'Deactivate editor@curiouslearning.org' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(rowOf('editor@curiouslearning.org').getByRole('button', { name: 'Deactivate editor@curiouslearning.org' }))
    // The first is still in flight: the pressed button is aria-disabled, and pressing it again neither asks nor sends.
    expect(button).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(button)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(remove).toHaveBeenCalledTimes(1)
    finish()
    expect(await within(screen.getByRole('status')).findByText('Deactivated')).toBeInTheDocument()
    // The actions come back once the list has reloaded.
    await waitFor(() =>
      expect(rowOf('editor@curiouslearning.org').getByRole('button', { name: 'Deactivate editor@curiouslearning.org' })).not.toHaveAttribute('aria-disabled'),
    )
  })

  it('never says "Remove" (spec 047, US1)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    expect(screen.queryByRole('button', { name: /remove/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/remove/i)).not.toBeInTheDocument()
  })

  it('says deactivated users stay listed and can be reactivated (Git Issue 117)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    const add = await region('Add user')
    expect(add.getByText('Deactivated users stay listed. Reactivate brings back the same account and its history.')).toBeInTheDocument()
    expect(screen.queryByText(/not listed/)).not.toBeInTheDocument()
  })

  it('brings back the same account when a deactivated email is added again (spec 047, US2)', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    const id = controls.db.users.find((u) => u.email === 'reviewer@partner.org')?.id
    await (await region('All users')).findByRole('table')
    await userEvent.click(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))
    await rowOf('reviewer@partner.org').findByRole('button', { name: 'Reactivate reviewer@partner.org' })
    const add = await region('Add user')
    await userEvent.type(add.getByLabelText('Email'), 'reviewer@partner.org')
    await userEvent.type(add.getByLabelText('Note'), 'Back again')
    await userEvent.click(add.getByRole('button', { name: 'Add user' }))
    expect(await rowOf('reviewer@partner.org').findByText('Active')).toBeInTheDocument()
    expect(screen.getAllByRole('cell', { name: 'reviewer@partner.org' })).toHaveLength(1)
    expect(controls.db.users.find((u) => u.email === 'reviewer@partner.org')).toMatchObject({ id, note: 'Back again' })
  })

  it('shows the error and changes nothing when an active email is added again (spec 047, US2)', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    const before = controls.db.users.map((u) => ({ ...u }))
    const add = await region('Add user')
    await userEvent.type(add.getByLabelText('Email'), 'reviewer@partner.org')
    await userEvent.click(add.getByRole('button', { name: 'Add user' }))
    expect(await screen.findByText('reviewer@partner.org is already on the allowlist')).toBeInTheDocument()
    expect(controls.db.users).toEqual(before)
  })

  it('offers to try again when the users fail to load (spec 077, US1)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    jest.spyOn(api.users, 'list').mockRejectedValueOnce(new Error('Users are unavailable'))
    renderAppWithApi(api, { url: '/users' })
    expect(await screen.findByText('Users are unavailable')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again loading the users' }))
    expect(await (await region('All users')).findByRole('table')).toBeInTheDocument()
    expect(screen.queryByText('Users are unavailable')).not.toBeInTheDocument()
  })

  it('shows each role in words in the role select, saving the same values (spec 077, US4)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('All users')).findByRole('table')
    const role = rowOf('reviewer@partner.org').getByRole('combobox', { name: 'Role of reviewer@partner.org' })
    expect(within(role).getAllByRole('option').map((o) => [o.getAttribute('value'), o.textContent])).toEqual([
      ['admin', 'Admin'],
      ['user', 'User'],
      ['contributor', 'Contributor'],
      ['asset-reviewer', 'Asset reviewer'],
      ['game-reviewer', 'Game reviewer'],
    ])
  })
})
