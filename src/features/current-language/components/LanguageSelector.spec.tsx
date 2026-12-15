import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { Link, Outlet } from 'react-router'

import { ApiError, type CmsApi } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { defaultSeed, seedIds } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { LANGUAGE_KEY } from '../model/currentLanguage'
import { useCurrentLanguageCode, useListOnLanguageChange } from './current-language-context'
import { CurrentLanguageProvider } from './CurrentLanguageProvider'
import { LanguageSelector } from './LanguageSelector'

function Chosen() {
  return <output aria-label="Chosen code">{useCurrentLanguageCode() ?? 'none'}</output>
}

/** What the signed-in shell has: the provider around the header's picker and the sections. */
function Layout() {
  return (
    <CurrentLanguageProvider>
      <LanguageSelector />
      <Chosen />
      <nav aria-label="Test links">
        <Link to="/elsewhere">elsewhere</Link>
      </nav>
      <Outlet />
    </CurrentLanguageProvider>
  )
}

function Detail() {
  useListOnLanguageChange('/graphemes')
  return <p>grapheme page</p>
}

/** The person comes back to the CMS's browser tab (spec 077, US5). */
function returnToTab() {
  jest.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

function setup({ url = '/home', mock = createMockApi({ signedInAs: 'user' }) } = {}) {
  return renderRoute(<p>unused</p>, {
    path: '/unused',
    url,
    api: mock.api,
    controls: mock.controls,
    routes: [
      {
        element: <Layout />,
        children: [
          { path: '/home', element: <p>home page</p> },
          { path: '/elsewhere', element: <p>elsewhere page</p> },
          { path: '/graphemes', element: <p>graphemes list</p> },
          { path: '/graphemes/:id', element: <Detail /> },
        ],
      },
    ],
  })
}

const picker = () => screen.findByRole('combobox', { name: 'Language' })
const chosen = () => screen.getByRole('status', { name: 'Chosen code' })

describe('LanguageSelector (spec 007, US1)', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => jest.restoreAllMocks())

  it('lists every pickable language (in setup and active, not retired), with English chosen when nothing is remembered', async () => {
    setup()
    const select = await picker()
    expect(select).toHaveValue('en')
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'English (en)',
      'Haitian Creole (haitian-creole)',
      'Hindi (hi)',
      'Swahili (sw)',
      'Zulu (zu)',
    ])
    expect(chosen()).toHaveTextContent('en')
  })

  it('takes the first language when there is no English', async () => {
    const seed = defaultSeed()
    seed.languages = seed.languages.filter((l) => l.code !== 'en')
    setup({ mock: createMockApi({ signedInAs: 'user', seed }) })
    expect(await picker()).toHaveValue('haitian-creole')
  })

  it('falls back to English when the remembered language is retired, without overwriting the remembered one', async () => {
    window.localStorage.setItem(LANGUAGE_KEY, 'bn')
    setup()
    expect(await picker()).toHaveValue('en')
    expect(window.localStorage.getItem(LANGUAGE_KEY)).toBe('bn')
  })

  it('drops a language retired meanwhile when the person comes back to the tab, and falls back if it was the chosen one (spec 077, US5)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    window.localStorage.setItem(LANGUAGE_KEY, 'sw')
    setup({ mock })
    expect(await picker()).toHaveValue('sw')
    await mock.api.languages.setStatus('sw', 'retired')
    returnToTab()
    await waitFor(() => expect(within(screen.getByRole('combobox')).queryByRole('option', { name: /Swahili/ })).toBeNull())
    expect(screen.getByRole('combobox')).toHaveValue('en')
  })

  it('keeps working on every language when the state config cannot be loaded', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.stateMachines, 'get').mockRejectedValue(new Error('Boom'))
    setup({ mock })
    const select = await picker()
    expect(select).toHaveValue('en')
    expect(within(select).getAllByRole('option')).toHaveLength(6)
  })

  it('remembers the choice in this browser', async () => {
    const first = setup()
    await userEvent.selectOptions(await picker(), 'sw')
    expect(chosen()).toHaveTextContent('sw')
    expect(window.localStorage.getItem(LANGUAGE_KEY)).toBe('sw')
    first.unmount()
    setup()
    expect(await picker()).toHaveValue('sw')
  })

  it('uses the default when the remembered language no longer exists', async () => {
    window.localStorage.setItem(LANGUAGE_KEY, 'tlh')
    setup()
    expect(await picker()).toHaveValue('en')
  })

  it('still works when the browser refuses storage', async () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    setup()
    await userEvent.selectOptions(await picker(), 'hi')
    expect(await picker()).toHaveValue('hi')
    expect(chosen()).toHaveTextContent('hi')
  })

  it('says when the languages cannot be loaded, and retries', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const list = jest.fn(mock.api.languages.list).mockRejectedValueOnce(new ApiError('Database unavailable', 503))
    const api: CmsApi = { ...mock.api, languages: { ...mock.api.languages, list } }
    setup({ mock: { api, controls: mock.controls } })
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the languages: Database unavailable")
    expect(chosen()).toHaveTextContent('none')
    await userEvent.click(screen.getByRole('button', { name: 'Retry loading the languages' }))
    expect(await picker()).toHaveValue('en')
  })

  it('says when there are no languages', async () => {
    const seed = defaultSeed()
    seed.languages = []
    setup({ mock: createMockApi({ signedInAs: 'user', seed }) })
    expect(await screen.findByText('No languages yet')).toBeInTheDocument()
    expect(chosen()).toHaveTextContent('none')
  })

  it('has no axe violations', async () => {
    const { container } = setup()
    await picker()
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('CurrentLanguageProvider (spec 007, US1)', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => jest.restoreAllMocks())

  it('picks up a language added elsewhere when the person comes back to the tab (spec 077, US5)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    setup({ mock })
    await picker()
    await mock.api.languages.create({ code: 'yo', displayName: 'Yoruba', displayNameNative: '', description: '' })
    expect(screen.queryByRole('option', { name: 'Yoruba (yo)' })).not.toBeInTheDocument()
    returnToTab()
    expect(await screen.findByRole('option', { name: 'Yoruba (yo)' })).toBeInTheDocument()
  })

  it('does not request the language list again when the person moves between pages (spec 077, US5)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const list = jest.spyOn(mock.api.languages, 'list')
    setup({ mock })
    await picker()
    const before = list.mock.calls.length
    await userEvent.click(screen.getByRole('link', { name: 'elsewhere' }))
    expect(await screen.findByText('elsewhere page')).toBeInTheDocument()
    expect(list).toHaveBeenCalledTimes(before)
  })

  it('keeps the last list when a refresh fails', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    setup({ mock })
    await picker()
    mock.controls.failNext('Internal Server Error')
    returnToTab()
    expect(await picker()).toHaveValue('en')
    expect(screen.queryByText(/Couldn't load the languages/)).not.toBeInTheDocument()
  })

  it('throws a clear error outside the provider', () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Chosen />)).toThrow('useCurrentLanguage must be used inside <CurrentLanguageProvider>')
  })
})

describe('useListOnLanguageChange (spec 007, FR-005)', () => {
  beforeEach(() => window.localStorage.clear())

  it('stays on the page while the language is unchanged', async () => {
    const { router } = setup({ url: `/graphemes/${seedIds.grapheme('c')}` })
    expect(await picker()).toHaveValue('en')
    expect(screen.getByText('grapheme page')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(`/graphemes/${seedIds.grapheme('c')}`)
  })

  it('opens the list when another language is chosen', async () => {
    const { router } = setup({ url: `/graphemes/${seedIds.grapheme('c')}` })
    await userEvent.selectOptions(await picker(), 'sw')
    expect(await screen.findByText('graphemes list')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/graphemes')
  })
})
