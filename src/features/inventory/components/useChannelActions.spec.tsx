import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { renderRoute } from '@/test/render'

import { buildTree } from '../model/buildTree'
import { ChannelButton } from './ChannelButton'
import { InventoryTree } from './InventoryTree'
import { useChannelActions } from './useChannelActions'

/**
 * Spec 023 (CLT-215): the Content versions page no longer offers promote/demote, so the hidden hook is tested on the
 * tree it used to drive. CLT-221 deletes the hook, the button and this spec.
 */
function ChannelHarness() {
  const api = useApi()
  const result = useAsync(() => api.content.inventory(), [api])
  const channel = useChannelActions(result.reload)
  if (result.status !== 'ready') return null
  return (
    <InventoryTree
      engines={buildTree(result.data)}
      renderItem={(item, label) => (
        <li>
          <ChannelButton item={item} label={label} onToggle={(i) => void channel.toggle(i)} />
        </li>
      )}
    />
  )
}

const setup = async () => {
  const view = renderRoute(<ChannelHarness />, { path: '/inventory', role: 'user' })
  await screen.findByRole('list', { name: 'Word Garden content' })
  return view
}
const status = (controls: ReturnType<typeof renderRoute>['controls'], id: string) =>
  controls.db.items.find((i) => i.id === id)?.status

describe('promote and demote (US3)', () => {
  it('promotes a development item after confirmation', async () => {
    const { controls } = await setup()
    await userEvent.click(screen.getByRole('button', { name: 'development: promote to production — Engine runtime v2' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Promote to production?' })
    expect(dialog).toHaveTextContent('Engine runtime — feed-the-monster (v2)')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Promote' }))
    expect(await screen.findByText('Promoted to production')).toBeInTheDocument()
    expect(status(controls, 'item-002')).toBe('production')
    expect(await screen.findByRole('button', { name: 'production: demote to development — Engine runtime v2' })).toBeInTheDocument()
  })

  it('confirms twice before a cascading demotion and reports the dependants', async () => {
    const { controls } = await setup()
    const wg = within(screen.getByRole('list', { name: 'Word Garden content' }))
    await userEvent.click(wg.getByRole('button', { name: 'production: demote to development — Engine runtime v1' }))
    const first = await screen.findByRole('alertdialog', { name: 'Demote to development?' })
    expect(first).toHaveTextContent('It will be removed from the production manifest and the APK pre-load bundle.')
    await userEvent.click(within(first).getByRole('button', { name: 'Demote' }))

    const second = await screen.findByRole('alertdialog', { name: 'This will also demote everything below it (3 items)' })
    expect(second).toHaveTextContent('• Core pack — word-garden / the-fox (v1)')
    expect(second).toHaveTextContent('• Language pack — word-garden / the-fox / sw (v1)')
    await userEvent.click(within(second).getByRole('button', { name: 'Demote all' }))

    expect(await screen.findByText('Demoted to development (+3 dependent items)')).toBeInTheDocument()
    expect(controls.db.items.filter((i) => i.engineSlug === 'word-garden' && i.status === 'production')).toHaveLength(0)
  })

  it('demotes a leaf item with a single confirmation', async () => {
    const { controls } = await setup()
    const ftm = within(screen.getByRole('list', { name: 'Feed The Monster content' }))
    await userEvent.click(ftm.getByRole('button', { name: 'production: demote to development — Swahili v1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Demote' }))
    expect(await screen.findByText('Demoted to development')).toBeInTheDocument()
    expect(status(controls, 'item-005')).toBe('development')
  })

  it('changes nothing when either confirmation is cancelled', async () => {
    const { controls } = await setup()
    const wg = within(screen.getByRole('list', { name: 'Word Garden content' }))
    await userEvent.click(wg.getByRole('button', { name: 'production: demote to development — Engine runtime v1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Demote' }))
    await screen.findByRole('alertdialog', { name: /also demote/ })
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(status(controls, 'item-008')).toBe('production')

    await userEvent.click(screen.getByRole('button', { name: 'development: promote to production — Engine runtime v2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(status(controls, 'item-002')).toBe('development')
  })

  it('shows server errors as a notification', async () => {
    const { controls } = await setup()
    await userEvent.click(screen.getByRole('button', { name: 'development: promote to production — Engine runtime v2' }))
    controls.failNext('Promotion is locked during publishing')
    await userEvent.click(screen.getByRole('button', { name: 'Promote' }))
    expect(await screen.findByText('Promotion is locked during publishing')).toBeInTheDocument()
  })
})
