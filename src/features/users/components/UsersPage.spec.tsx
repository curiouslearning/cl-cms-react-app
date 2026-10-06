import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderApp } from '@/app/test/renderApp'

const region = (name: string) => screen.findByRole('region', { name }).then((el) => within(el))
const rowOf = (email: string) => within(screen.getByRole('cell', { name: email }).closest('tr') ?? document.body)

describe('UsersPage (US8)', () => {
  it('lists allowed users with role, auto-add manifest, note and who added them', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    const users = await region('Allowed users')
    await users.findByRole('table')
    const reviewer = rowOf('reviewer@partner.org')
    expect(reviewer.getByRole('combobox', { name: 'Role of reviewer@partner.org' })).toHaveValue('user')
    expect(reviewer.getByRole('combobox', { name: 'Auto-add manifest of reviewer@partner.org' })).toHaveDisplayValue('hindi-pilot')
    expect(reviewer.getByText('Reviewer')).toBeInTheDocument()
    expect(reviewer.getByText('admin@curiouslearning.org')).toBeInTheDocument()
    expect(
      within(reviewer.getByRole('combobox', { name: 'Auto-add manifest of reviewer@partner.org' }))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['—', 'English (en)', 'Kiswahili (sw)', 'all-development', 'hindi-pilot'])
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

  it('changes a role and an auto-add manifest', async () => {
    const { controls } = renderApp({ url: '/users', signedInAs: 'admin' })
    await (await region('Allowed users')).findByRole('table')
    await userEvent.selectOptions(rowOf('reviewer@partner.org').getByRole('combobox', { name: /Role of/ }), 'contributor')
    expect(await screen.findByText('Role updated')).toBeInTheDocument()
    await userEvent.selectOptions(rowOf('reviewer@partner.org').getByRole('combobox', { name: /Auto-add manifest/ }), 'mf-en')
    expect(await screen.findByText('Auto-add manifest updated')).toBeInTheDocument()
    expect(controls.db.users.find((u) => u.email === 'reviewer@partner.org')).toMatchObject({ role: 'contributor', autoAddManifest: 'mf-en' })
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
})
