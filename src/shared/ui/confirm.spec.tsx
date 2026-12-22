import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { ConfirmProvider } from './confirm'
import { useConfirm } from './confirm-context'

function Asker() {
  const confirm = useConfirm()
  const [answer, setAnswer] = useState('none')
  const ask = async () => {
    const ok = await confirm({ title: 'Delete language "zu"?', description: 'It has no content.', confirmLabel: 'Delete', destructive: true })
    setAnswer(ok ? 'yes' : 'no')
  }
  return (
    <>
      <button type="button" onClick={() => void ask()}>
        Ask
      </button>
      <p>answer: {answer}</p>
    </>
  )
}

/** Asks with a title only, as removing a recording does. */
function BareAsker() {
  const confirm = useConfirm()
  return (
    <button type="button" onClick={() => void confirm({ title: 'Remove the audio of "cat"?', confirmLabel: 'Remove', destructive: true })}>
      Ask
    </button>
  )
}

const setup = () =>
  render(
    <ConfirmProvider>
      <Asker />
    </ConfirmProvider>,
  )

describe('ConfirmProvider', () => {
  it('resolves true when confirmed', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete language "zu"?' })
    expect(dialog).toHaveTextContent('It has no content.')
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('answer: yes')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('reads a confirmation without a description once: its title names it and nothing repeats it as a description (Git Issue 150, US7)', async () => {
    render(
      <ConfirmProvider>
        <BareAsker />
      </ConfirmProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove the audio of "cat"?' })
    expect(dialog).not.toHaveAccessibleDescription()
    expect(within(dialog).getAllByText('Remove the audio of "cat"?')).toHaveLength(1)
  })

  it('resolves false when cancelled', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(await screen.findByText('answer: no')).toBeInTheDocument()
  })

  it('resolves false when dismissed with Escape', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }))
    await userEvent.keyboard('{Escape}')
    expect(await screen.findByText('answer: no')).toBeInTheDocument()
  })

  it('focuses Cancel first so Enter does not confirm by accident', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }))
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it.each([
    ['dismissed with Escape', '{Escape}'],
    ['cancelled with Enter', '{Enter}'],
  ])('returns focus to the control that asked when %s', async (_, keys) => {
    const user = userEvent.setup()
    setup()
    const ask = screen.getByRole('button', { name: 'Ask' })
    await user.click(ask)
    await user.keyboard(keys)
    expect(await screen.findByText('answer: no')).toBeInTheDocument()
    await waitFor(() => expect(ask).toHaveFocus())
  })

  it('returns focus to the control that asked after confirming', async () => {
    const user = userEvent.setup()
    setup()
    const ask = screen.getByRole('button', { name: 'Ask' })
    await user.click(ask)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('answer: yes')).toBeInTheDocument()
    await waitFor(() => expect(ask).toHaveFocus())
  })

  it('is a modal alert dialog that a click outside does not dismiss (spec 004, T010)', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete language "zu"?' })
    expect(dialog).toHaveAccessibleDescription('It has no content.')
    // Modal: the page behind it is hidden from assistive technology.
    expect(screen.queryByRole('button', { name: 'Ask' })).not.toBeInTheDocument()
    // The area around the dialog, where a click outside it lands.
    const outside = dialog.parentElement
    if (!outside) throw new Error('no area around the dialog')
    await user.click(outside)
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByText('answer: none')).toBeInTheDocument()
  })

  it('keeps the app, answers no, and asks for a reload when the confirmation code cannot load (QA MUI-6, T034, T050)', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    // A failed dynamic import stays failed for that URL until the page reloads, so a retry in place can't work.
    const loadDialog = jest.fn(() => Promise.reject(new TypeError('Failed to fetch dynamically imported module: /assets/confirm-dialog.js')))
    const onReload = jest.fn()
    render(
      <ConfirmProvider loadDialog={loadDialog} onReload={onReload}>
        <Asker />
      </ConfirmProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }))
    expect(await screen.findByText('answer: no')).toBeInTheDocument()
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent("Part of the CMS couldn't be downloaded, so nothing was changed.")
    expect(alert).toHaveTextContent('Reload the page to continue.')
    expect(alert).not.toHaveTextContent(/try again/i)

    // Asking again answers no at once and keeps the message: nothing is retried.
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }))
    expect(screen.getByText('answer: no')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(loadDialog).toHaveBeenCalledTimes(1)

    await userEvent.click(within(alert).getByRole('button', { name: 'Reload page' }))
    expect(onReload).toHaveBeenCalledTimes(1)
    jest.restoreAllMocks()
  })
})
