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

  it('has no "Auto-add manifest" column and does not load manifests (spec 023, US1, FR-003)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    const listManifests = jest.spyOn(api.manifests, 'list')
    renderAppWithApi(api, { url: '/users' })
    const users = await region('Allowed users')
    await users.findByRole('table')
    expect(users.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Email', 'Role', 'Note', 'Added by', 'Actions'])
    expect(screen.queryByRole('combobox', { name: /Auto-add manifest/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/manifest/i)).not.toBeInTheDocument()
    expect(listManifests).not.toHaveBeenCalled()
    expect(controls.db.users.length).toBeGreaterThan(0)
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

  it('removes a user after confirmation', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('Allowed users')).findByRole('table')
    await userEvent.click(rowOf('reviewer@partner.org').getByRole('button', { name: 'Remove reviewer@partner.org' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove user "reviewer@partner.org"?' })
    expect(dialog).toHaveTextContent('They will no longer be able to sign in.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'reviewer@partner.org' })).not.toBeInTheDocument())
    expect(controls.db.users.some((u) => u.email === 'reviewer@partner.org')).toBe(false)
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
