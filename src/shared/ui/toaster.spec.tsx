import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { useToast } from './toast-context'
import { TOAST_MS, ToastProvider } from './toaster'

function Trigger() {
  const toast = useToast()
  return (
    <>
      <button type="button" onClick={() => toast.show('Language updated')}>
        Save
      </button>
      <button type="button" onClick={() => toast.show('Boom', 'error')}>
        Fail
      </button>
    </>
  )
}

describe('ToastProvider', () => {
  afterEach(() => jest.useRealTimers())

  it('announces messages in a polite status region', async () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('status')).toHaveTextContent('Language updated')
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite')
  })

  it('removes a message after the toast duration', async () => {
    jest.useFakeTimers()
    const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) })
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Fail' }))
    expect(screen.getByText('Boom')).toBeInTheDocument()
    act(() => jest.advanceTimersByTime(TOAST_MS))
    expect(screen.queryByText('Boom')).not.toBeInTheDocument()
  })

  it('fails loudly outside the provider', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Trigger />)).toThrow('inside <ToastProvider>')
    spy.mockRestore()
  })
})
