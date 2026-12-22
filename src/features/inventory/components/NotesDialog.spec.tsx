import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderRoute } from '@/test/render'

import { InventoryPage } from './InventoryPage'

const setup = async (role: 'user' | 'contributor' = 'user') => {
  const view = renderRoute(<InventoryPage />, { path: '/inventory', role })
  await screen.findByRole('list', { name: 'Word Garden content' })
  return view
}

describe('version notes and orientation (US3)', () => {
  it('edits existing notes', async () => {
    const { controls } = await setup()
    await userEvent.click(screen.getByRole('button', { name: 'Edit version notes for Engine runtime v2 of Feed The Monster' }))
    const dialog = screen.getByRole('dialog', { name: 'Version notes' })
    expect(dialog).toHaveTextContent('Engine runtime — feed-the-monster (v2)')
    const box = within(dialog).getByLabelText('Notes')
    expect(box).toHaveValue('Faster boot on low-end devices')
    await userEvent.clear(box)
    await userEvent.type(box, 'Hotfix for audio')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save notes' }))
    expect(await screen.findByText('Hotfix for audio')).toBeInTheDocument()
    expect(screen.getByText('Notes saved')).toBeInTheDocument()
    expect(controls.db.items.find((i) => i.id === 'item-002')?.versionNotes).toBe('Hotfix for audio')
  })

  it('adds notes to an item without any, and clears them again', async () => {
    await setup()
    const sight = within(screen.getByRole('list', { name: 'Sight Words content' }))
    await userEvent.click(sight.getByRole('button', { name: 'Add version notes for Engine runtime v1 of Sight Words' }))
    await userEvent.type(screen.getByLabelText('Notes'), 'First build')
    await userEvent.click(screen.getByRole('button', { name: 'Save notes' }))
    expect(await sight.findByText('First build')).toBeInTheDocument()

    await userEvent.click(sight.getByRole('button', { name: 'Edit version notes for Engine runtime v1 of Sight Words' }))
    await userEvent.clear(screen.getByLabelText('Notes'))
    await userEvent.click(screen.getByRole('button', { name: 'Save notes' }))
    expect(await screen.findByText('Notes cleared')).toBeInTheDocument()
    await waitFor(() => expect(sight.queryByText('First build')).not.toBeInTheDocument())
  })

  it('closes without saving when cancelled or unchanged', async () => {
    const { api } = await setup()
    await userEvent.click(screen.getByRole('button', { name: 'Edit version notes for Engine runtime v2 of Feed The Monster' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'Edit version notes for Engine runtime v2 of Feed The Monster' }))
    const save = jest.spyOn(api.content, 'updateNotes')
    await userEvent.click(screen.getByRole('button', { name: 'Save notes' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(save).not.toHaveBeenCalled()
  })

  it('sets an engine orientation', async () => {
    const { controls } = await setup()
    const select = screen.getByRole('combobox', { name: 'Screen orientation for Word Garden' })
    expect(select).toHaveValue('landscape')
    await userEvent.selectOptions(select, 'auto')
    expect(await screen.findByText('Orientation set to auto')).toBeInTheDocument()
    expect(controls.db.engines.find((e) => e.slug === 'word-garden')?.orientation).toBe('auto')
    expect(select).toHaveValue('auto')
  })

  it('shows notes and orientation as plain text to contributors', async () => {
    await setup('contributor')
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /version notes/ })).not.toBeInTheDocument()
    expect(screen.getByText('Faster boot on low-end devices')).toBeInTheDocument()
    expect(screen.getAllByText('landscape')).toHaveLength(1)
  })
})
