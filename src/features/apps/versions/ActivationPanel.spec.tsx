import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderRoute } from '@/test/render'

import { SchemaVersionPage } from '../components/SchemaVersionPage'

const APP = PREVIEW_SEED_IDS.app

function render(revision: number, role: Role = 'admin', mock = createMockApi({ signedInAs: role })) {
  renderRoute(<SchemaVersionPage />, { path: '/apps/:id/schema/versions/:revision', url: `/apps/${APP}/schema/versions/${String(revision)}`, role, api: mock.api, controls: mock.controls })
  return mock
}
const panel = async () => within(await screen.findByRole('region', { name: 'Activation' }))

describe('ActivationPanel (spec 013, US8)', () => {
  it('lists what blocks activating a version, each content linked, and disables Activate (scenario 1)', async () => {
    render(2)
    const card = await panel()
    expect(await card.findByText('Not ready: one content blocks activation.')).toBeInTheDocument()
    const list = within(card.getByRole('list', { name: 'Contents that block activation' }))
    expect(list.getByRole('link', { name: 'English – waiting for 3.0.0' })).toHaveAttribute('href', `/apps/${APP}/contents/${PREVIEW_SEED_IDS.waiting}`)
    expect(list.getByText(/has no version for this schema version/)).toBeInTheDocument()
    expect(card.getByRole('button', { name: 'Activate version 3.0.0' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('activates a ready version after confirming; the page then says it is active (scenario 2)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const moved = await mock.api.appContents.get(APP, PREVIEW_SEED_IDS.moved, { schemaRevision: 2 })
    await mock.api.appContents.update(APP, PREVIEW_SEED_IDS.waiting, { data: moved.data, schemaRevision: 2 })
    render(2, 'admin', mock)
    const card = await panel()
    expect(await card.findByText('Ready to activate: every content has a version for 3.0.0.')).toBeInTheDocument()
    await userEvent.click(card.getByRole('button', { name: 'Activate version 3.0.0' }))
    const dialog = within(await screen.findByRole('alertdialog'))
    expect(dialog.getByText(/Every content of FTM references preview switches to its version for 3\.0\.0/)).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Activate' }))
    expect(await (await panel()).findByText('This is the active version: the content form and what the app receives.')).toBeInTheDocument()
    await expect(mock.api.schemas.active(APP)).resolves.toMatchObject({ revision: 2 })
  })

  it('shows the server’s blocking list when it refuses (409 ACTIVATION_BLOCKED, scenario 3)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    jest.spyOn(mock.api.schemas, 'readiness').mockResolvedValue({ revision: 2, active: false, ready: true, blocking: [] })
    render(2, 'admin', mock)
    const card = await panel()
    await userEvent.click(await card.findByRole('button', { name: 'Activate version 3.0.0' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Activate' }))
    expect(await card.findByText('Activation was refused: these contents still block it.')).toBeInTheDocument()
    expect(within(card.getByRole('list', { name: 'Contents that block activation' })).getByRole('link', { name: 'English – waiting for 3.0.0' })).toBeInTheDocument()
  })

  it('switches back to an older version the same way (scenario 4)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const moved = await mock.api.appContents.get(APP, PREVIEW_SEED_IDS.moved, { schemaRevision: 2 })
    await mock.api.appContents.update(APP, PREVIEW_SEED_IDS.waiting, { data: moved.data, schemaRevision: 2 })
    await mock.api.schemas.activate(APP, 2)
    render(1, 'admin', mock)
    const card = await panel()
    await userEvent.click(await card.findByRole('button', { name: 'Activate version 2.1.0' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Activate' }))
    await expect((async () => {
      await (await panel()).findByText(/^This is the active version/)
      return mock.api.schemas.active(APP)
    })()).resolves.toMatchObject({ revision: 1 })
  })

  it('shows editors the readiness but no Activate (scenario 6)', async () => {
    render(2, 'user')
    const card = await panel()
    await card.findByText('Not ready: one content blocks activation.')
    expect(card.queryByRole('button', { name: /^Activate/ })).not.toBeInTheDocument()
  })

  it('has no accessibility violations, with the confirmation open', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    jest.spyOn(mock.api.schemas, 'readiness').mockResolvedValue({ revision: 2, active: false, ready: true, blocking: [] })
    render(2, 'admin', mock)
    const card = await panel()
    await userEvent.click(await card.findByRole('button', { name: 'Activate version 3.0.0' }))
    await screen.findByRole('alertdialog')
    expect(await axe(document.body)).toHaveNoViolations()
  })
})
