import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderThemed } from '@/test/style'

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

  it('shows each toast as a paper card inside the polite region, errors in the error color, never as an alert (T009)', async () => {
    renderThemed(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await userEvent.click(screen.getByRole('button', { name: 'Fail' }))
    const region = screen.getByRole('status')
    expect(getComputedStyle(screen.getByText('Language updated')).backgroundColor).toBe('var(--mui-palette-background-paper)')
    expect(getComputedStyle(screen.getByText('Language updated')).color).toBe('var(--mui-palette-text-primary)')
    expect(getComputedStyle(screen.getByText('Boom')).color).toBe('var(--mui-palette-error-main)')
    // MUI's Snackbar would announce assertively (role="alert"); toasts stay polite (spec 004, clarifications).
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(region).toContainElement(screen.getByText('Boom'))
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
