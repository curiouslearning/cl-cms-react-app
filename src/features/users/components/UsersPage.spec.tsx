import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderApp, renderAppWithApi } from '@/app/test/renderApp'
import { createMockApi } from '@/shared/api/mock/createMockApi'

const region = (name: string) => screen.findByRole('region', { name }).then((el) => within(el))
const rowOf = (email: string) => within(screen.getByRole('cell', { name: email }).closest('tr') ?? document.body)

describe('UsersPage (US8)', () => {
  it('lists allowed users with role, note and who added them', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    const users = await region('Allowed users')
    await users.findByRole('table')
    const reviewer = rowOf('reviewer@partner.org')
    expect(reviewer.getByRole('combobox', { name: 'Role of reviewer@partner.org' })).toHaveValue('user')
    expect(reviewer.getByText('Reviewer')).toBeInTheDocument()
    expect(reviewer.getByText('admin@curiouslearning.org')).toBeInTheDocument()
  })

  it('shows the columns Email, Role, Note, Added by and the actions', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    const users = await region('Allowed users')
    await users.findByRole('table')
    expect(users.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Email', 'Role', 'Note', 'Added by', 'Actions'])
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
    await (await region('Allowed users')).findByRole('table')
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
    await (await region('Allowed users')).findByRole('table')
    await userEvent.selectOptions(rowOf('reviewer@partner.org').getByRole('combobox', { name: /Role of/ }), 'contributor')
    expect(await screen.findByText('Role updated')).toBeInTheDocument()
    expect(controls.db.users.find((u) => u.email === 'reviewer@partner.org')).toMatchObject({ role: 'contributor' })
  })

  it('puts the previous value back when saving fails', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('Allowed users')).findByRole('table')
    controls.failNext('Database is read-only')
    const role = rowOf('reviewer@partner.org').getByRole('combobox', { name: /Role of/ })
    await userEvent.selectOptions(role, 'admin')
    expect(await screen.findByText('Database is read-only')).toBeInTheDocument()
    await waitFor(() => expect(role).toHaveValue('user'))
  })

  it('deactivates a user after confirmation (spec 047, US1)', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('Allowed users')).findByRole('table')
    await userEvent.click(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Deactivate user "reviewer@partner.org"?' })
    expect(dialog).toHaveTextContent('They will no longer be able to sign in. Adding the email again brings back the same account.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Deactivate' }))
    expect(await screen.findByText('Deactivated')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'reviewer@partner.org' })).not.toBeInTheDocument())
    expect(controls.db.users.some((u) => u.email === 'reviewer@partner.org')).toBe(false)
  })

  it('moves focus to the "Allowed users" title once a user is deactivated (their row and its button are gone)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('Allowed users')).findByRole('table')
    await userEvent.click(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'reviewer@partner.org' })).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Allowed users' })).toHaveFocus())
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
    await (await region('Allowed users')).findByRole('table')
    const button = rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' })
    await userEvent.click(button)
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    // The busy row says so, and every other row's Deactivate is aria-disabled until the answer.
    expect(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivating reviewer@partner.org' })).toHaveAttribute('aria-disabled', 'true')
    expect(rowOf('editor@curiouslearning.org').getByRole('button', { name: 'Deactivate editor@curiouslearning.org' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(rowOf('editor@curiouslearning.org').getByRole('button', { name: 'Deactivate editor@curiouslearning.org' }))
    // The first is still in flight: pressing again neither asks nor sends.
    await userEvent.click(button)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(remove).toHaveBeenCalledTimes(1)
    finish()
    expect(await screen.findByText('Deactivated')).toBeInTheDocument()
    expect(rowOf('editor@curiouslearning.org').getByRole('button', { name: 'Deactivate editor@curiouslearning.org' })).not.toHaveAttribute('aria-disabled')
  })

  it('never says "Remove" (spec 047, US1)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('Allowed users')).findByRole('table')
    expect(screen.queryByRole('button', { name: /remove/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/remove/i)).not.toBeInTheDocument()
  })

  it('says deactivated users are not listed and can be added again (spec 047, US2)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    const add = await region('Add user')
    expect(
      add.getByText('Deactivated users are not listed. Adding the email of a deactivated user brings back the same account and its history.'),
    ).toBeInTheDocument()
  })

  it('brings back the same account when a deactivated email is added again (spec 047, US2)', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    const id = controls.db.users.find((u) => u.email === 'reviewer@partner.org')?.id
    await (await region('Allowed users')).findByRole('table')
    await userEvent.click(rowOf('reviewer@partner.org').getByRole('button', { name: 'Deactivate reviewer@partner.org' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Deactivate' }))
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'reviewer@partner.org' })).not.toBeInTheDocument())
    const add = await region('Add user')
    await userEvent.type(add.getByLabelText('Email'), 'reviewer@partner.org')
    await userEvent.type(add.getByLabelText('Note'), 'Back again')
    await userEvent.click(add.getByRole('button', { name: 'Add user' }))
    expect(await screen.findByRole('cell', { name: 'reviewer@partner.org' })).toBeInTheDocument()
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
    expect(await (await region('Allowed users')).findByRole('table')).toBeInTheDocument()
    expect(screen.queryByText('Users are unavailable')).not.toBeInTheDocument()
  })

  it('shows each role in words in the role select, saving the same values (spec 077, US4)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('Allowed users')).findByRole('table')
    const role = rowOf('reviewer@partner.org').getByRole('combobox', { name: 'Role of reviewer@partner.org' })
    expect(within(role).getAllByRole('option').map((o) => [o.getAttribute('value'), o.textContent])).toEqual([
      ['admin', 'Admin'],
      ['user', 'User'],
      ['contributor', 'Contributor'],
    ])
  })
})
