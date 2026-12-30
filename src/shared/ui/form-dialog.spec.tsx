import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { DialogTitle } from './dialog'
import { FormDialog } from './form-dialog'

describe('FormDialog (Git Issue 62)', () => {
  it('closes with Escape, the backdrop or Close, and with none of them while it saves', async () => {
    const onClose = jest.fn()
    const dialog = (saving: boolean) => (
      <FormDialog saving={saving} onClose={onClose}>
        <DialogTitle>New thing</DialogTitle>
      </FormDialog>
    )
    const { rerender } = render(dialog(true))
    const backdrop = () => screen.getByRole('dialog', { name: 'New thing' }).parentElement ?? document.body
    await userEvent.keyboard('{Escape}')
    await userEvent.click(backdrop())
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    rerender(dialog(false))
    await userEvent.keyboard('{Escape}')
    await userEvent.click(backdrop())
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(3)
  })
})
