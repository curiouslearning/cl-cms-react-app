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

  it('is a modal dialog named by its title and described by its description, with a Close button (spec 004, T010)', async () => {
    const user = userEvent.setup()
    render(<Opener />)
    await user.click(screen.getByRole('button', { name: 'Open notes' }))
    const dialog = await screen.findByRole('dialog', { name: 'Notes' })
    expect(dialog).toHaveAccessibleDescription('Edit the notes.')
    // Modal: the page behind it is hidden from assistive technology.
    expect(screen.queryByRole('button', { name: 'Elsewhere' })).not.toBeInTheDocument()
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
    // Compact: one line, cut with an ellipsis rather than wrapping.
    const title = getComputedStyle(screen.getByRole('heading', { name: 'Feed The Monster · production' }))
    expect(title.whiteSpace).toBe('nowrap')
    expect(title.textOverflow).toBe('ellipsis')
  })

  it('draws a visually hidden description 1 px by 1 px (Git Issue 150, US1)', async () => {
    render(
      <Dialog open onOpenChange={() => undefined}>
        <DialogContent showCloseButton={false}>
          <DialogTitle>Preview</DialogTitle>
          <DialogDescription visuallyHidden>Game preview with its console output</DialogDescription>
        </DialogContent>
      </Dialog>,
    )
    await screen.findByRole('dialog', { name: 'Preview' })
    const hidden = getComputedStyle(screen.getByText('Game preview with its console output'))
    expect([hidden.position, hidden.width, hidden.height]).toEqual(['absolute', '1px', '1px'])
  })

  it('can refuse to close on a click outside it', async () => {
    const user = userEvent.setup()
    render(<Opener dismissOnBackdrop={false} />)
    await user.click(screen.getByRole('button', { name: 'Open notes' }))
    const dialog = await screen.findByRole('dialog', { name: 'Notes' })
    // The area around the dialog, where a click outside it lands.
    const outside = dialog.parentElement
    if (!outside) throw new Error('no area around the dialog')
    await user.click(outside)
    expect(screen.getByRole('dialog', { name: 'Notes' })).toBeInTheDocument()
  })
})
