import { reloadPage } from './reload'

describe('reloadPage', () => {
  it('asks the browser to reload the page', () => {
    const reload = jest.fn()
    reloadPage({ reload })
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
