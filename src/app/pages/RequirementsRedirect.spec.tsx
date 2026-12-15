import { screen, waitFor } from '@testing-library/react'

import { renderApp } from '../test/renderApp'

const at = (router: { state: { location: { pathname: string; search: string } } }) => `${router.state.location.pathname}${router.state.location.search}`

describe('the retired Asset requirements address leads to the activity library, or to Language assets (Git Issue #75, US1)', () => {
  it('keeps the game, the book and the language of an old link', async () => {
    const { router } = renderApp({ url: '/inventory/requirements?engine=word-garden&book=the-fox&language=sw', signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Activity library' })
    expect(at(router)).toBe('/activity-library?engine=word-garden&book=the-fox&language=sw')
    expect(await screen.findByRole('heading', { level: 2, name: 'Swahili (sw)' })).toBeInTheDocument()
    expect(screen.queryByText(/POC for CLT-129/)).not.toBeInTheDocument()
  })

  it('keeps only the parameters the old link had, and nothing else', async () => {
    const { router } = renderApp({ url: '/inventory/requirements?engine=feed-the-monster&other=1', signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Activity library' })
    expect(at(router)).toBe('/activity-library?engine=feed-the-monster')
  })

  it('lands an old link for a language with no versions of the game on its check, as the old page showed (US6)', async () => {
    const { router } = renderApp({ url: '/inventory/requirements?engine=feed-the-monster&language=zu', signedInAs: 'contributor' })
    await screen.findByRole('heading', { level: 1, name: 'Activity library' })
    expect(at(router)).toBe('/activity-library?engine=feed-the-monster&language=zu')
    expect(await screen.findByText('No “zu” versions for this game.')).toBeInTheDocument()
    expect(await screen.findByText('The game has no requirements list in use, so nothing is checked.')).toBeInTheDocument()
  })

  it.each([
    ['only a language', '/inventory/requirements?language=zu'],
    ['a language and a book but no game', '/inventory/requirements?book=the-fox&language=zu'],
  ])('opens Language assets for the language of an old link with %s, with no stray parameter (US1 AC5)', async (_, url) => {
    const { router } = renderApp({ url, signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Language assets' })
    expect(at(router)).toBe('/inventory/requirements/language-assets?language=zu')
  })

  it('opens the activity library with nothing picked from the bare address', async () => {
    const { router } = renderApp({ url: '/inventory/requirements', signedInAs: 'contributor' })
    await screen.findByRole('heading', { level: 1, name: 'Activity library' })
    expect(at(router)).toBe('/activity-library')
    expect(await screen.findByText('Pick a game, a book or a language to see its details.')).toBeInTheDocument()
  })

  it('replaces the old address in history: Back does not return to it', async () => {
    const { router } = renderApp({ url: '/inventory', signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Content versions' })
    await router.navigate('/inventory/requirements?engine=feed-the-monster')
    await screen.findByRole('heading', { level: 1, name: 'Activity library' })
    await router.navigate(-1)
    await waitFor(() => expect(at(router)).toBe('/inventory'))
  })
})
