import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderSection } from '@/test/renderSection'

import { GroupsPage } from './GroupsPage'

const GROUP_ROUTES = [{ path: '/groups', element: <GroupsPage />, children: [{ index: true, element: null }, { path: ':id', element: null }] }]

/** The seed's open group with a Swahili study manifest, opened as `role`. */
async function open({ role = 'user' }: { readonly role?: 'user' | 'contributor' } = {}) {
  const mock = createMockApi({ signedInAs: 'user' })
  const { api } = mock
  const study = await api.gameManifests.create({ purpose: 'study', langCode: 'sw', name: 'Swahili study' })
  const [north] = await api.groups.list()
  if (!north) throw new Error('the seed has a group')
  const group = await api.groups.give(north.id, study.id, north.version)
  mock.controls.signInAs(role)
  const view = renderSection(GROUP_ROUTES, { url: `/groups/${group.id}`, role, mock })
  await screen.findByRole('heading', { level: 2, name: 'Pilot schools, north' })
  return { ...view, group, study }
}

const panel = () => within(screen.getByRole('region', { name: 'Pilot schools, north' }))
const table = () => within(panel().getByRole('region', { name: 'Languages with their own content' }))

describe('GroupPage: what a group gets (Git Issue 65, US1)', () => {
  it('shows the code, the description, who changed it, and each language with its manifest, purpose and state', async () => {
    const { container, study } = await open({ role: 'contributor' })
    expect(panel().getByText('pilot-north')).toBeInTheDocument()
    expect(panel().getByText('Ten schools, first term.')).toBeInTheDocument()
    expect(panel().getByText(/by editor@curiouslearning\.org/)).toBeInTheDocument()
    const row = table().getByRole('row', { name: /Swahili study/ })
    await waitFor(() => expect(row).toHaveTextContent('Swahili (sw)'))
    expect(within(row).getByRole('link', { name: 'Swahili study' })).toHaveAttribute('href', `/manifests/${study.id}`)
    expect(row).toHaveTextContent('Study')
    expect(row).toHaveTextContent('Development')
    expect(panel().getByText('Every other language gets the normal content.')).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('says a group without manifests gets the normal content in every language', async () => {
    renderSection(GROUP_ROUTES, { url: '/groups/91000000-0000-4000-8000-000000000001' })
    await screen.findByRole('heading', { level: 2, name: 'Pilot schools, north' })
    expect(panel().getByText('This group has no manifests, so it gets the normal content in every language.')).toBeInTheDocument()
    expect(panel().queryByRole('table')).not.toBeInTheDocument()
  })

  it('copies the code, and says so when the browser refuses', async () => {
    const user = userEvent.setup()
    await open({ role: 'contributor' })
    await user.click(panel().getByRole('button', { name: 'Copy code' }))
    expect(await navigator.clipboard.readText()).toBe('pilot-north')
    expect(await screen.findByText('Code copied')).toBeInTheDocument()
    jest.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('denied'))
    await user.click(panel().getByRole('button', { name: 'Copy code' }))
    expect(await screen.findByText("Couldn't copy the code. Select it and copy it yourself.")).toBeInTheDocument()
  })

  it('offers a contributor nothing that changes the group', async () => {
    await open({ role: 'contributor' })
    expect(panel().getAllByRole('button').map((b) => b.textContent)).toEqual(['Copy code'])
  })
})

describe('GroupPage: name and description (Git Issue 65, US1)', () => {
  const edit = async () => {
    await userEvent.click(panel().getByRole('button', { name: 'Edit name and description' }))
    return within(await screen.findByRole('dialog', { name: 'Name and description' }))
  }

  it('saves a new name, in the list too, and says the code stays', async () => {
    await open()
    const dialog = await edit()
    expect(dialog.getByText('The code pilot-north stays as it is.')).toBeInTheDocument()
    const name = dialog.getByRole('textbox', { name: 'Name' })
    expect(name).toHaveAccessibleDescription(/^Don't enter names/)
    await userEvent.clear(name)
    await userEvent.type(name, 'Northern pilot')
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Northern pilot' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /^Northern pilot/ })).toBeInTheDocument()
  })

  it('sends nothing when nothing changed, and keeps the dialog open on an empty name or a refusal', async () => {
    const { api } = await open()
    const update = jest.spyOn(api.groups, 'update')
    let dialog = await edit()
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(update).not.toHaveBeenCalled()
    dialog = await edit()
    await userEvent.clear(dialog.getByRole('textbox', { name: 'Name' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }))
    expect(dialog.getByRole('alert')).toHaveTextContent('Give the group a name.')
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), 'North')
    update.mockRejectedValueOnce(new ApiError('Boom', 500))
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await dialog.findByRole('alert')).toHaveTextContent("Couldn't save the name and description: Boom")
    expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('North')
  })

  it('overwrites nothing when someone else changed the group: it says so and shows the group as it is now', async () => {
    const { api, group } = await open()
    const dialog = await edit()
    await api.groups.update(group.id, { name: 'Changed by a colleague' }, group.version)
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), ' 2')
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Someone else changed this group. It was loaded again, so check it and try again.')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 2, name: 'Changed by a colleague' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('GroupPage: give and take away (Git Issue 65, US1)', () => {
  const openGive = async () => {
    await userEvent.click(panel().getByRole('button', { name: 'Give a manifest' }))
    return within(await screen.findByRole('dialog', { name: 'Give a manifest' }))
  }
  const optionsOf = (select: HTMLElement) => within(select).getAllByRole('option').map((o) => o.textContent)

  it('offers every manifest but language manifests and those the group lists, and gives the chosen one', async () => {
    const { api } = await open()
    await api.gameManifests.create({ purpose: 'pilot', langCode: 'en', name: 'English pilot' })
    const dialog = await openGive()
    const select = await dialog.findByRole('combobox', { name: 'Manifest' })
    expect(optionsOf(select)).toEqual(['Choose a manifest', 'English (en): English pilot (Pilot, Development)'])
    expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations()
    await userEvent.click(dialog.getByRole('button', { name: 'Give manifest' }))
    expect(dialog.getByRole('alert')).toHaveTextContent('Choose a manifest.')
    await userEvent.selectOptions(select, 'English (en): English pilot (Pilot, Development)')
    expect(dialog.queryByText(/takes the place of/)).not.toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Give manifest' }))
    expect(await table().findByRole('link', { name: 'English pilot' })).toBeInTheDocument()
    expect(table().getByRole('link', { name: 'Swahili study' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says beforehand which manifest of the language it takes the place of, then lists the new one', async () => {
    const { api } = await open()
    await api.gameManifests.create({ purpose: 'study', langCode: 'sw', name: 'Swahili study, arm B' })
    const dialog = await openGive()
    await userEvent.selectOptions(await dialog.findByRole('combobox', { name: 'Manifest' }), 'Swahili (sw): Swahili study, arm B (Study, Development)')
    expect(dialog.getByText('It takes the place of "Swahili study", which the group has for Swahili now.')).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Give manifest' }))
    expect(await table().findByRole('link', { name: 'Swahili study, arm B' })).toBeInTheDocument()
    expect(table().queryByRole('link', { name: 'Swahili study' })).not.toBeInTheDocument()
  })

  it('says where to make a manifest when none can be given', async () => {
    await open()
    const dialog = await openGive()
    expect(await dialog.findByText(/^There is no study, pilot or other manifest left to give\./)).toBeInTheDocument()
    expect(dialog.getByRole('link', { name: 'Go to Manifests' })).toHaveAttribute('href', '/manifests')
    expect(dialog.queryByRole('button', { name: 'Give manifest' })).not.toBeInTheDocument()
  })

  it('loads the manifests again after a failure, and keeps the dialog open with the reason of a refusal', async () => {
    const { api } = await open()
    const pilot = await api.gameManifests.create({ purpose: 'pilot', langCode: 'en', name: 'English pilot' })
    jest.spyOn(api.gameManifests, 'list').mockRejectedValueOnce(new ApiError('Boom', 500))
    const dialog = await openGive()
    await userEvent.click(await dialog.findByRole('button', { name: 'Try again: load the manifests' }))
    await userEvent.selectOptions(await dialog.findByRole('combobox', { name: 'Manifest' }), pilot.id)
    await api.gameManifests.remove(pilot.id, pilot.version)
    await userEvent.click(dialog.getByRole('button', { name: 'Give manifest' }))
    expect(await dialog.findByRole('alert')).toHaveTextContent(/^Couldn't give the manifest: /)
  })

  it('takes a manifest away once confirmed, and nothing when it is not', async () => {
    await open()
    const take = () => userEvent.click(table().getByRole('button', { name: 'Take away Swahili study' }))
    await take()
    let dialog = within(await screen.findByRole('alertdialog'))
    expect(dialog.getByText(/The group gets the normal content in Swahili again\. The manifest itself stays\./)).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    await take()
    dialog = within(await screen.findByRole('alertdialog'))
    await userEvent.click(dialog.getByRole('button', { name: 'Take away' }))
    expect(await panel().findByText(/^This group has no manifests/)).toBeInTheDocument()
    // The button used is gone with its row.
    expect(panel().getByRole('button', { name: 'Give a manifest' })).toHaveFocus()
  })

  it('says why a manifest could not be taken away', async () => {
    const { api } = await open()
    jest.spyOn(api.groups, 'take').mockRejectedValueOnce(new ApiError('Boom', 500))
    await userEvent.click(table().getByRole('button', { name: 'Take away Swahili study' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Take away' }))
    expect(await screen.findByText("Couldn't take the manifest away: Boom")).toBeInTheDocument()
    expect(table().getByRole('link', { name: 'Swahili study' })).toBeInTheDocument()
  })
})

describe('GroupPage: close and reopen (Git Issue 65, US2)', () => {
  const buttons = () => panel().getAllByRole('button').map((b) => b.textContent)

  it('closes a group once confirmed: it keeps its code and manifests and offers only Reopen', async () => {
    const { container, controls, group } = await open()
    await userEvent.click(panel().getByRole('button', { name: 'Close group' }))
    const dialog = within(await screen.findByRole('alertdialog'))
    expect(dialog.getByText(/It takes no other change until it is reopened, and its code stays taken\./)).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Close group' }))
    const reopen = await panel().findByRole('button', { name: 'Reopen group' })
    expect(reopen).toHaveFocus()
    expect(panel().getByText('Closed')).toBeInTheDocument()
    expect(buttons()).toEqual(['Reopen group', 'Copy code'])
    expect(table().getByRole('link', { name: 'Swahili study' })).toBeInTheDocument()
    expect(controls.db.groups.find((g) => g.id === group.id)?.status).toBe('closed')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('reopens without asking, with its code and manifests as they were', async () => {
    const { api, group } = await open()
    await userEvent.click(panel().getByRole('button', { name: 'Close group' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Close group' }))
    await userEvent.click(await panel().findByRole('button', { name: 'Reopen group' }))
    expect(await panel().findByRole('button', { name: 'Close group' })).toHaveFocus()
    expect(await api.groups.get(group.id)).toMatchObject({ status: 'open', code: 'pilot-north', manifests: group.manifests })
  })

  it('shows the group closed when someone else closed it first', async () => {
    const { api, group } = await open()
    await api.groups.update(group.id, { status: 'closed' }, group.version)
    await userEvent.click(panel().getByRole('button', { name: 'Close group' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Close group' }))
    expect(await screen.findByText(/^Someone else changed this group\./)).toBeInTheDocument()
    expect(await panel().findByRole('button', { name: 'Reopen group' })).toBeInTheDocument()
  })

  it('says why a group could not be closed', async () => {
    const { api } = await open()
    jest.spyOn(api.groups, 'update').mockRejectedValueOnce(new ApiError('Boom', 500))
    await userEvent.click(panel().getByRole('button', { name: 'Close group' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Close group' }))
    expect(await screen.findByText("Couldn't close the group: Boom")).toBeInTheDocument()
    expect(panel().getByRole('button', { name: 'Close group' })).toBeInTheDocument()
  })
})
