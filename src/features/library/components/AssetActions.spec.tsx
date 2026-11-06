import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'

import { AssetActions } from './AssetActions'
import { renderForm } from './renderForm'

async function open(role: 'user' | 'contributor' = 'user') {
  const mock = createMockApi({ signedInAs: role })
  const asset = await mock.api.library.asset(seedIds.word('cat'))
  const onChanged = jest.fn()
  renderForm(() => <AssetActions asset={asset} onChanged={onChanged} />, { mock, role })
  return { onChanged, mock }
}

describe('AssetActions (spec 016, US4 scenario 4)', () => {
  it('has an Edit button that opens the type’s dialog, and reports a saved change', async () => {
    const { onChanged } = await open()
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit word' }))
    await userEvent.type(await dialog.findByLabelText('Gloss'), '!')
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('returns focus to Edit when the dialog closes', async () => {
    await open()
    const edit = await screen.findByRole('button', { name: 'Edit' })
    await userEvent.click(edit)
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Edit word' })).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(edit).toHaveFocus())
  })
})
