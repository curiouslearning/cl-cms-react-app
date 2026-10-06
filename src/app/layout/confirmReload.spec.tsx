import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderApp } from '../test/renderApp'

// The confirmation dialog's code "fails to download", as a browser reports it (spec 004, T050, T054).
jest.mock('@/shared/ui/confirm-dialog', () => {
  throw new TypeError('Failed to fetch dynamically imported module: https://cms.example/assets/confirm-dialog-x1.js')
})

/** What jsdom reported on the console: the real reloadPage reaching location.reload, or an error on the way. */
const consoleMessages = (spy: jest.SpyInstance) =>
  spy.mock.calls.map((args: unknown[]) => args.map((a) => (a instanceof Error ? a.message : String(a))).join(' '))

describe('reloading after the confirmation failed to load (T054)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('reloads the page through the real reloadPage, with no click event passed as its target (QA)', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    renderApp({ url: '/languages', signedInAs: 'user' })
    await userEvent.click(await screen.findByRole('button', { name: 'Delete zu' }))
    const notice = await screen.findByRole('alert')
    expect(notice).toHaveTextContent('Reload the page to continue.')
    errors.mockClear()

    await userEvent.click(within(notice).getByRole('button', { name: 'Reload page' }))
    const messages = consoleMessages(errors)
    // jsdom can't navigate; it reports that location.reload() was called, which is what a browser would do.
    expect(messages.some((m) => m.includes('Not implemented: navigation'))).toBe(true)
    expect(messages.some((m) => m.includes('is not a function'))).toBe(false)
  })
})
