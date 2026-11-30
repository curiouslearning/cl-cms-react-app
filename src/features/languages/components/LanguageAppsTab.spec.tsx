import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'
import type { MockDb } from '@/shared/api/mock/db'
import { defaultSeed } from '@/shared/api/mock/seed'

const appsList = () => screen.findByRole('list', { name: 'Apps in order' })
/** The app rows of a list (not the problem lines nested in them). */
const appItems = (list: HTMLElement) => within(list).getAllByRole('listitem').filter((li) => li.parentElement === list)
const row = async (title: string) => within(await appsList()).getByRole('listitem', { name: title })

/** The seed with Swahili's Feed The Monster set to a saved title. */
function withTitle(seed: MockDb): MockDb {
  seed.languageAppOverrides = [
    { langCode: 'sw', appKey: 'feed-the-monster', state: 'on', title: 'Lisha Mnyama', sortOrder: null, updatedBy: 'x', updatedAt: 'y' },
  ]
  return seed
}

describe('LanguageAppsTab: see a language\'s apps (spec 024, US1)', () => {
  it('lists every app that has a lang pack in the language (AC1)', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'contributor' })
    const items = appItems(await appsList())
    expect(items.map((li) => li.getAttribute('aria-label'))).toEqual([
      'Feed The Monster',
      'Sight Words',
      'The Big Tree',
      'The Fox',
      'The Lost Kite',
    ])
  })

  it('shows the title, engine and book, the pack versions that go live and the state (AC2)', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'user' })
    const fox = within(await row('The Fox'))
    expect(fox.getByText('Default title')).toBeInTheDocument()
    expect(fox.getByText('word-garden')).toBeInTheDocument()
    expect(fox.getByText('the-fox')).toBeInTheDocument()
    expect(fox.getByText(/Goes live: Engine v1 · Book v1 · Language v1/)).toBeInTheDocument()
    expect(fox.getByText('Visible')).toBeInTheDocument()
  })

  it('marks an edited title with its default (AC2)', async () => {
    renderApp({ url: '/languages/sw', signedInAs: 'user', seed: withTitle(defaultSeed()) })
    expect(within(await row('Lisha Mnyama')).getByText('Edited title (default: Feed The Monster)')).toBeInTheDocument()
  })

  it('says why an app can not be published, in plain words (AC2)', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'user' })
    const sight = within(await row('Sight Words'))
    expect(sight.getByText('Not published')).toBeInTheDocument()
    expect(within(sight.getByRole('list', { name: 'Problems of Sight Words' })).getByText(/Missing icon: upload language pack v1 again/)).toBeInTheDocument()
  })

  it('names a missing game runtime and the engine ZIP to upload (AC2)', async () => {
    const seed = defaultSeed()
    seed.items = seed.items.filter((i) => !(i.kind === 'engine' && i.engineSlug === 'feed-the-monster'))
    renderApp({ url: '/languages/sw', signedInAs: 'user', seed })
    expect(within(await row('Feed The Monster')).getByText('Missing game runtime: upload the feed-the-monster engine ZIP')).toBeInTheDocument()
  })

  it('shows the icon, or a placeholder when the app has none', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'user' })
    expect((await row('The Fox')).querySelector('img')).not.toBeNull()
    expect((await row('Sight Words')).querySelector('img')).toBeNull()
  })

  it('says the language will not be published until one app is visible (AC7)', async () => {
    renderApp({ url: '/languages/hi', signedInAs: 'user' })
    await appsList()
    expect(screen.getByText(/Hindi will not be published until at least one app is visible/)).toBeInTheDocument()
  })

  it('has no "not published" notice while an app is visible', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'user' })
    await appsList()
    expect(screen.queryByText(/will not be published until/)).not.toBeInTheDocument()
  })

  it.each([
    ['zu', 'draft'],
    ['bn', 'retired'],
  ])('says a %s language (%s) is not published in that status (AC8)', async (code, status) => {
    renderApp({ url: `/languages/${code}`, signedInAs: 'user' })
    expect(await screen.findByText(new RegExp(`This language is ${status === 'draft' ? 'a draft' : 'retired'}: it is not published`))).toBeInTheDocument()
  })

  it('keeps the list working for a draft language (AC8)', async () => {
    const seed = defaultSeed()
    seed.languages = seed.languages.map((l) => (l.code === 'sw' ? { ...l, status: 'draft' } : l))
    renderApp({ url: '/languages/sw', signedInAs: 'user', seed })
    expect(await screen.findByText(/This language is a draft/)).toBeInTheDocument()
    expect(appItems(await appsList())).toHaveLength(2)
  })

  it('links to the Upload page when the language has no lang packs (AC9)', async () => {
    renderApp({ url: '/languages/zu', signedInAs: 'user' })
    expect(await screen.findByText(/This language has no lang packs yet/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Upload a lang pack' })).toHaveAttribute('href', '/upload')
    expect(screen.queryByRole('list', { name: 'Apps in order' })).not.toBeInTheDocument()
  })

  it('says changes go live only after Publish, with a link to it (AC12)', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'contributor' })
    expect(await screen.findByText(/Changes here go live for app users only after the next Publish/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Publish' })).toHaveAttribute('href', '/publish')
  })

  it('shows removed apps in a "Removed" section', async () => {
    const seed = defaultSeed()
    seed.languageAppOverrides = [{ langCode: 'en', appKey: 'sight-words', state: 'removed', title: null, sortOrder: null, updatedBy: 'x', updatedAt: 'y' }]
    renderApp({ url: '/languages/en', signedInAs: 'user', seed })
    const removed = await screen.findByRole('list', { name: 'Removed apps' })
    expect(within(removed).getByRole('listitem', { name: 'Sight Words' })).toBeInTheDocument()
    expect(within(await appsList()).queryByRole('listitem', { name: 'Sight Words' })).not.toBeInTheDocument()
  })

  it('shows a load failure and loads the list on "Try again"', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    await appsList()
    // Leave and come back with the server down, then try again once it is up.
    controls.setOffline(true)
    await userEvent.click(screen.getByRole('tab', { name: 'Details' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Apps' }))
    const retry = await screen.findByRole('button', { name: 'Try again loading the apps' })
    controls.setOffline(false)
    await userEvent.click(retry)
    expect(await appsList()).toBeInTheDocument()
  })

  it('has no accessibility violations with problems and notices (AC13)', async () => {
    const { container } = renderApp({ url: '/languages/hi', signedInAs: 'contributor' })
    await appsList()
    expect(await axe(container)).toHaveNoViolations()
  })
})
