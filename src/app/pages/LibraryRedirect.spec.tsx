import { screen, waitFor } from '@testing-library/react'

import { seedIds } from '@/shared/api/mock/seed'

import { renderApp } from '../test/renderApp'

const at = (router: { state: { location: { pathname: string; search: string } } }) => `${router.state.location.pathname}${router.state.location.search}`

describe('the former Graphemes and Words URLs lead into the library (spec 016, US6 scenario 2)', () => {
  it.each([
    ['/graphemes', '/library?tab=letters'],
    ['/graphemes/new', '/library?tab=letters'],
    ['/words', '/library?tab=words'],
    ['/words/new', '/library?tab=words'],
  ])('%s lands on %s', async (from, to) => {
    const { router } = renderApp({ url: from, signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Language library' })
    expect(at(router)).toBe(to)
  })

  it('opens an old item link on its tab with the item selected', async () => {
    const c = seedIds.grapheme('c')
    const cat = seedIds.word('cat')
    const first = renderApp({ url: `/graphemes/${c}`, signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Language library' })
    expect(at(first.router)).toBe(`/library?tab=letters&asset=${c}`)
    first.unmount()
    const second = renderApp({ url: `/words/${cat}`, signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Language library' })
    expect(at(second.router)).toBe(`/library?tab=words&asset=${cat}`)
    expect(await screen.findByRole('button', { name: 'cat' })).toHaveAttribute('aria-current', 'true')
  })

  it('escapes an id that needs it', async () => {
    const { router } = renderApp({ url: '/words/a%20b%2Fc', signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Language library' })
    expect(router.state.location.search).toBe('?tab=words&asset=a%20b%2Fc')
  })

  it('replaces the old URL in history: Back does not loop', async () => {
    const { router } = renderApp({ url: '/languages', signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Languages' })
    await router.navigate('/graphemes')
    await screen.findByRole('heading', { level: 1, name: 'Language library' })
    expect(at(router)).toBe('/library?tab=letters')
    await router.navigate(-1)
    await waitFor(() => expect(router.state.location.pathname).toBe('/languages'))
  })

  it('does not ask a contributor for more than the library does (no role guard on the redirects)', async () => {
    const { router } = renderApp({ url: '/graphemes/new', signedInAs: 'contributor' })
    await screen.findByRole('heading', { level: 1, name: 'Language library' })
    expect(at(router)).toBe('/library?tab=letters')
  })
})
