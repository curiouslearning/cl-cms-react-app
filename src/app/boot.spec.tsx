import { act, screen } from '@testing-library/react'
import type { Root } from 'react-dom/client'

import type { ApiEnv } from '@/shared/api'

import { boot } from './boot'

/** The build settings of a production build in mock mode (no delay, the role picker). */
const ENV: ApiEnv = { BASE_URL: '/', DEV: false, VITE_API_MODE: 'mock' }

/** The page as `index.html` serves it: `#root` holding the "Loading the CMS…" placeholder. */
function servedRoot(): HTMLElement {
  const element = document.createElement('div')
  element.id = 'root'
  element.innerHTML = '<p class="cms-boot" role="status">Loading the CMS…</p>'
  document.body.append(element)
  return element
}

let started: { root: Root; element: HTMLElement } | null = null

afterEach(() => {
  if (started) {
    const { root, element } = started
    act(() => root.unmount())
    element.remove()
    started = null
  }
})

async function start(load?: Parameters<typeof boot>[2]) {
  const element = servedRoot()
  expect(screen.getByRole('status')).toHaveTextContent('Loading the CMS…')
  const root = await act(() => boot(element, ENV, load))
  started = { root, element }
}

describe('boot (spec 077, US1)', () => {
  it('replaces "Loading the CMS…" with the start-up failure page when the data layer cannot be loaded', async () => {
    await start(() => Promise.reject(new Error('Boom at start-up')))
    expect(screen.queryByText('Loading the CMS…')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: "The CMS couldn't be loaded" })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Boom at start-up')
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument()
  })

  it('replaces "Loading the CMS…" with the CMS once the data layer is loaded', async () => {
    await start()
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.queryByText('Loading the CMS…')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: "The CMS couldn't be loaded" })).not.toBeInTheDocument()
  })

  it('refuses a page without the root element', () => {
    expect(() => boot(null, ENV)).toThrow('Root element #root not found')
  })
})
