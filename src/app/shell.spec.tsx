import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { reloadPage } from './pages/reload'
import { renderApp } from './test/renderApp'

jest.mock('./pages/reload', () => ({ reloadPage: jest.fn() }))

// The signed-in shell's code "fails to download": its dynamic import rejects, as a browser's does (T038).
jest.mock('./layout/SignedInShell', () => {
  throw new TypeError('Failed to fetch dynamically imported module: https://cms.example/assets/SignedInShell-x1.js')
})

describe('the signed-in shell loads on demand (spec 004, T038)', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  })
  afterEach(() => jest.restoreAllMocks())

  it('explains a shell that cannot be downloaded and offers a reload, keyboard first', async () => {
    renderApp({ url: '/languages', signedInAs: 'user' })
    expect(await screen.findByRole('heading', { name: "The CMS couldn't be loaded" })).toBeInTheDocument()
    const reload = screen.getByRole('button', { name: 'Reload page' })
    reload.focus()
    await userEvent.keyboard('{Enter}')
    expect(reloadPage).toHaveBeenCalledTimes(1)
  })
})
