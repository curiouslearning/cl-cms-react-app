import { act, render, screen } from '@testing-library/react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { axe } from 'jest-axe'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'

import { RouterSpy, type RouterRecord } from '../test/RouterSpy'

import { reloadPage } from './reload'
import { RouteErrorBoundary } from './RouteErrorBoundary'
import { StartupFailure, type RouteErrorVariant } from './RouteErrorPage'

jest.mock('./reload', () => ({ reloadPage: jest.fn() }))

const chunkError = () => new TypeError('Failed to fetch dynamically imported module: /assets/inventory-a3Z.js')

let failure: Error | null = null
function Section() {
  if (failure) throw failure
  return <h2>Section content</h2>
}

function renderFailing(error: Error, variant: RouteErrorVariant) {
  failure = error
  const record: RouterRecord = {}
  render(
    <MemoryRouter initialEntries={['/inventory?tab=1']}>
      <Routes>
        <Route
          path="/inventory"
          element={
            <RouteErrorBoundary variant={variant}>
              <Section />
            </RouteErrorBoundary>
          }
        />
      </Routes>
      <RouterSpy record={record} />
    </MemoryRouter>,
  )
  return record
}

describe('RouteErrorPage (US2)', () => {
  beforeEach(() => {
    jest.mocked(reloadPage).mockClear()
    // React and the router report caught errors on the console; keep the output readable.
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  })
  afterEach(() => jest.restoreAllMocks())

  it('explains a section whose code could not be downloaded and offers only a reload', async () => {
    renderFailing(chunkError(), 'section')
    expect(await screen.findByRole('heading', { name: "This section couldn't be loaded" })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'A newer version of the CMS may have been released, or your connection dropped.',
    )
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reload page' }))
    expect(reloadPage).toHaveBeenCalledTimes(1)
  })

  it('shows the message of a section that crashed, with Try again and Reload page', async () => {
    renderFailing(new TypeError("Cannot read properties of undefined (reading 'map')"), 'section')
    expect(
      await screen.findByRole('heading', { name: 'Something went wrong while showing this section' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent("Cannot read properties of undefined (reading 'map')")
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('renders the section again on Try again, at the same address, without a reload', async () => {
    const router = renderFailing(new Error('Boom'), 'section')
    await screen.findByRole('alert')
    failure = null
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Section content' })).toBeInTheDocument()
    expect(router.location).toMatchObject({ pathname: '/inventory', search: '?tab=1' })
    expect(reloadPage).not.toHaveBeenCalled()
  })

  it('shows the error again when Try again fails the same way', async () => {
    renderFailing(new Error('Boom'), 'section')
    await screen.findByRole('alert')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Boom')
  })

  it('replaces the whole page for a failure outside any section, offering a reload', async () => {
    renderFailing(new Error('Layout broke'), 'page')
    expect(await screen.findByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Layout broke')
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reload page' }))
    expect(reloadPage).toHaveBeenCalledTimes(1)
  })

  it('names the whole CMS when its code fails to download outside any section', async () => {
    renderFailing(chunkError(), 'page')
    expect(await screen.findByRole('heading', { name: "The CMS couldn't be loaded" })).toBeInTheDocument()
  })
})

describe('StartupFailure (spec 077, US1)', () => {
  beforeEach(() => jest.mocked(reloadPage).mockClear())

  it('replaces "Loading the CMS…" when the data layer could not be downloaded, offering a reload', async () => {
    const { container } = render(<StartupFailure error={chunkError()} />)
    expect(screen.getByRole('heading', { level: 1, name: "The CMS couldn't be loaded" })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(/couldn't be downloaded/)
    await userEvent.click(screen.getByRole('button', { name: 'Reload page' }))
    expect(reloadPage).toHaveBeenCalledTimes(1)
    expect(await axe(container)).toHaveNoViolations()
  })

  it('puts focus on its heading and names the tab after it, so the failure is the first thing heard', () => {
    document.title = 'Curious Learning · Content Management'
    render(<StartupFailure error={chunkError()} />)
    expect(screen.getByRole('heading', { level: 1, name: "The CMS couldn't be loaded" })).toHaveFocus()
    expect(document.title).toBe("The CMS couldn't be loaded · Curious Learning · Content Management")
  })

  it('shows the message when the data layer failed for another reason', async () => {
    render(<StartupFailure error={new Error('Boom at start-up')} />)
    expect(screen.getByRole('heading', { level: 1, name: "The CMS couldn't be loaded" })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Boom at start-up')
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument()
  })

  it('applies a stored dark choice on its first render, before the first paint (spec 112)', () => {
    localStorage.setItem('mui-mode', 'dark')
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    // One synchronous render and commit outside act(): only what the first render applies is on <html> afterwards.
    const reactActEnvironment = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', false)
    try {
      flushSync(() => root.render(<StartupFailure error={chunkError()} />))
      expect(document.documentElement.getAttribute('data-mui-color-scheme')).toBe('dark')
    } finally {
      Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', reactActEnvironment)
      act(() => root.unmount())
      container.remove()
      localStorage.clear()
      document.documentElement.removeAttribute('data-mui-color-scheme')
    }
  })
})
