import { reloadPage } from './reload'

describe('reloadPage', () => {
  it('asks the browser to reload the page', () => {
    const reload = jest.fn()
    reloadPage({ reload })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads the current window by default', () => {
    // jsdom has no navigation: it reports "Not implemented" on the console instead of reloading, which proves the
    // call reached window.location.reload.
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      reloadPage()
      expect(consoleError).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('Not implemented') }))
    } finally {
      consoleError.mockRestore()
    }
  })
})

