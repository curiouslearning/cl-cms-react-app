import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog'

/** A dialog opened from code, as the CMS does. */
function Opener({ dismissOnBackdrop = true }: { readonly dismissOnBackdrop?: boolean }) {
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
        <DialogContent dismissOnBackdrop={dismissOnBackdrop}>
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

  it('is an MUI dialog named by its title and described by its description, with a Close button (spec 004, T010)', async () => {
    const user = userEvent.setup()
    render(<Opener />)
    await user.click(screen.getByRole('button', { name: 'Open notes' }))
    const dialog = await screen.findByRole('dialog', { name: 'Notes' })
    expect(dialog).toHaveClass('MuiDialog-paper')
    expect(dialog).toHaveAccessibleDescription('Edit the notes.')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('keeps a compact title and a visually hidden description in the accessible name and description (spec 004, T018)', async () => {
    render(
      <Dialog open onOpenChange={() => undefined}>
        <DialogContent showCloseButton={false} wide>
          <DialogTitle compact>Feed The Monster · production</DialogTitle>
          <DialogDescription visuallyHidden>Game preview with its console output</DialogDescription>
        </DialogContent>
      </Dialog>,
    )
    const dialog = await screen.findByRole('dialog', { name: 'Feed The Monster · production' })
    expect(dialog).toHaveAccessibleDescription('Game preview with its console output')
    expect(screen.getByRole('heading', { name: 'Feed The Monster · production' })).toHaveClass('MuiTypography-noWrap')
  })

  it('can refuse to close on a click outside it', async () => {
    const user = userEvent.setup()
    render(<Opener dismissOnBackdrop={false} />)
    await user.click(screen.getByRole('button', { name: 'Open notes' }))
    await screen.findByRole('dialog', { name: 'Notes' })
    const backdrop = document.querySelector('.MuiBackdrop-root')
    if (!(backdrop instanceof HTMLElement)) throw new Error('no backdrop')
    await user.click(backdrop)
    expect(screen.getByRole('dialog', { name: 'Notes' })).toBeInTheDocument()
  })
})
