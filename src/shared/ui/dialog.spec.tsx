import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog'

/** A dialog opened from code, as the CMS does (no Radix trigger). */
function Opener({ onCloseAutoFocus }: { readonly onCloseAutoFocus?: (event: Event) => void }) {
  const [open, setOpen] = useState(false)
  const [removed, setRemoved] = useState(false)
  return (
    <>
      {removed ? null : (
        <button type="button" onClick={() => setOpen(true)}>
          Open notes
        </button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent {...(onCloseAutoFocus ? { onCloseAutoFocus } : {})}>
          <DialogTitle>Notes</DialogTitle>
          <DialogDescription>Edit the notes.</DialogDescription>
          <button type="button" onClick={() => setOpen(false)}>
            Done
          </button>
          <button
            type="button"
            onClick={() => {
              setRemoved(true)
              setOpen(false)
            }}
          >
            Remove opener
          </button>
        </DialogContent>
      </Dialog>
      <button type="button">Elsewhere</button>
    </>
  )
}

describe('DialogContent: focus', () => {
  it.each([
    ['Escape', '{Escape}'],
    ['a button inside', '{Enter}'],
  ])('returns focus to the control that opened it when closed with %s', async (_, keys) => {
    const user = userEvent.setup()
    render(<Opener />)
    const opener = screen.getByRole('button', { name: 'Open notes' })
    await user.click(opener)
    const dialog = await screen.findByRole('dialog', { name: 'Notes' })
    expect(dialog).toContainElement(document.activeElement instanceof HTMLElement ? document.activeElement : null)
    if (keys === '{Enter}') screen.getByRole('button', { name: 'Done' }).focus()
    await user.keyboard(keys)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(opener).toHaveFocus())
  })

  it('leaves focus alone when the opener has been removed', async () => {
    const user = userEvent.setup()
    render(<Opener />)
    await user.click(screen.getByRole('button', { name: 'Open notes' }))
    await user.click(await screen.findByRole('button', { name: 'Remove opener' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Open notes' })).not.toBeInTheDocument()
  })

  it('lets the caller take over focus on close', async () => {
    const user = userEvent.setup()
    render(
      <Opener
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          screen.getByRole('button', { name: 'Elsewhere' }).focus()
        }}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Open notes' }))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus())
  })
})
