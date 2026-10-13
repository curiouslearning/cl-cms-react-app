import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { itemLabel } from './formSettings'
import { Collapsible, ItemButtons } from './templates'

function Harness({ build }: { readonly build: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible label="Puzzle 2" open={open} onToggle={() => setOpen((o) => !o)}>
      {() => {
        build()
        return <p>Puzzle fields</p>
      }}
    </Collapsible>
  )
}

describe('editor templates (spec 008, research R19)', () => {
  it('builds a closed item’s content only once it is opened', async () => {
    const build = jest.fn()
    render(<Harness build={build} />)
    const toggle = screen.getByRole('button', { name: 'Open Puzzle 2' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Puzzle fields')).not.toBeInTheDocument()
    expect(build).not.toHaveBeenCalled()
    await userEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Close Puzzle 2' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Puzzle fields')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close Puzzle 2' }))
    expect(screen.queryByText('Puzzle fields')).not.toBeInTheDocument()
  })

  it('names item buttons after the item and disables impossible moves', async () => {
    const onRemove = jest.fn()
    render(
      <ItemButtons label="Stone 1" canMoveUp={false} canMoveDown onMoveUp={jest.fn()} onMoveDown={jest.fn()} onRemove={onRemove} />,
    )
    expect(screen.getByRole('button', { name: 'Move Stone 1 up' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move Stone 1 down' })).toBeEnabled()
    await userEvent.click(screen.getByRole('button', { name: 'Remove Stone 1' }))
    expect(onRemove).toHaveBeenCalled()
  })

  it.each([
    [{ title: 'Stone' }, 0, 'Stone 1'],
    [{}, 2, 'Item 3'],
  ])('labels items from their schema title: %j #%d → %s', (schema, index, label) => {
    expect(itemLabel(schema, index)).toBe(label)
  })
})
