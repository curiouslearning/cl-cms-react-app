import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { ConfirmProvider } from './confirm'
import { useConfirm } from './confirm-context'
import { ToastProvider } from './toaster'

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

  it('keeps the app, answers no and says why when the confirmation code cannot load, then loads it on the next try (QA MUI-6, T034)', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    let offline = true
    const loadDialog = () =>
      offline ? Promise.reject(new TypeError('Failed to fetch dynamically imported module: /assets/confirm-dialog.js')) : import('./confirm-dialog')
    render(
      <ToastProvider>
        <ConfirmProvider loadDialog={loadDialog}>
          <Asker />
        </ConfirmProvider>
      </ToastProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }))
    expect(await screen.findByText('answer: no')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent("Couldn't open the confirmation, so nothing was changed.")
    expect(screen.getByRole('button', { name: 'Ask' })).toBeInTheDocument()

    offline = false
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }))
    expect(await screen.findByRole('alertdialog', { name: 'Delete language "zu"?' })).toBeInTheDocument()
    jest.restoreAllMocks()
  })
})
