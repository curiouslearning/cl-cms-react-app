import { reloadPage } from './reload'

describe('reloadPage', () => {
  afterEach(() => jest.restoreAllMocks())

  it('reloads the current page (jsdom reports the navigation it cannot perform)', () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    reloadPage()
    const messages = errors.mock.calls.map((args: unknown[]) => args.map((a) => (a instanceof Error ? a.message : String(a))).join(' '))
    expect(messages.some((m) => m.includes('Not implemented: navigation'))).toBe(true)
  })

  it('takes no parameters, so it is safe to pass straight to an event handler', () => {
    expect(reloadPage).toHaveLength(0)
  })
})
