import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp, renderAppWithApi } from '@/app/test/renderApp'
import { ApiError } from '@/shared/api'
import type { LanguageAppOverrideRecord, MockDb } from '@/shared/api/mock/db'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { defaultSeed } from '@/shared/api/mock/seed'

const appsList = () => screen.findByRole('list', { name: 'Apps in order' })
/** The app rows of a list (not the problem lines nested in them). */
const appItems = (list: HTMLElement) => within(list).getAllByRole('listitem').filter((li) => li.parentElement === list)
const row = async (title: string) => within(await appsList()).findByRole('listitem', { name: title })

/** The language manifest the mock keeps for a language, and one of its games (Git Issue 124: the Apps tab writes it). */
const languageManifest = (db: MockDb, code = 'en') => db.gameManifests.find((m) => m.purpose === 'language' && m.langCode === code)
const game = (db: MockDb, appKey: string) => languageManifest(db)?.entries.find((e) => e.appKey === appKey)

/** The seed with one app's old override row, which the language manifest is made from on first read. */
function withOverride(langCode: string, appKey: string, change: Partial<Pick<LanguageAppOverrideRecord, 'state' | 'title' | 'sortOrder'>>): MockDb {
  const seed = defaultSeed()
  seed.languageAppOverrides = [{ langCode, appKey, state: 'on', title: null, sortOrder: null, updatedBy: 'x', updatedAt: 'y', ...change }]
  return seed
}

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

  it('says "Goes live" on an app that is on, a "Not published" one included, and not on one that is off or removed (Git Issue 150, US2, review)', async () => {
    const { unmount } = renderApp({ url: '/languages/en', signedInAs: 'user', seed: withOverride('en', 'word-garden:the-fox', { state: 'off' }) })
    expect(within(await row('The Fox')).getByText('Off')).toBeInTheDocument()
    expect(within(await row('The Fox')).queryByText(/Goes live/)).not.toBeInTheDocument()
    expect(within(await row('Sight Words')).getByText(/Goes live: /)).toBeInTheDocument()
    unmount()
    renderApp({ url: '/languages/en', signedInAs: 'user', seed: withOverride('en', 'word-garden:the-fox', { state: 'removed' }) })
    const removed = await screen.findByRole('list', { name: 'Removed apps' })
    const fox = within(within(removed).getByRole('listitem', { name: 'The Fox' }))
    expect(fox.getByText('word-garden')).toBeInTheDocument()
    expect(fox.queryByText(/Goes live/)).not.toBeInTheDocument()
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

describe('LanguageAppsTab: turn apps off and on, remove and re-add (spec 024, US2)', () => {
  it('turns an app off: it stays in its place, greyed and marked "Off", and the state is saved (AC3)', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    const before = within(await appsList()).getAllByRole('listitem').map((li) => li.getAttribute('aria-label'))
    await userEvent.click(within(await row('The Fox')).getByRole('switch', { name: 'Show The Fox' }))
    const fox = within(await row('The Fox'))
    expect(await fox.findByText('Off')).toBeInTheDocument()
    expect(fox.getByRole('switch', { name: 'Show The Fox' })).not.toBeChecked()
    expect(within(await appsList()).getAllByRole('listitem').map((li) => li.getAttribute('aria-label'))).toEqual(before)
    await waitFor(() => expect(game(controls.db, 'word-garden:the-fox')?.enabled).toBe(false))
  })

  it('turns an off app on again (AC3)', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user', seed: withOverride('en', 'word-garden:the-fox', { state: 'off' }) })
    await userEvent.click(within(await row('The Fox')).getByRole('switch', { name: 'Show The Fox' }))
    expect(await within(await row('The Fox')).findByText('Visible')).toBeInTheDocument()
    await waitFor(() => expect(game(controls.db, 'word-garden:the-fox')?.enabled).toBe(true))
  })

  it('asks before removing, and cancelling changes nothing (AC4)', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    await userEvent.click(within(await row('The Fox')).getByRole('button', { name: 'Remove The Fox' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove "The Fox" from English?' })
    expect(within(dialog).getByText(/stays out, even when new packs are uploaded/)).toBeInTheDocument()
    expect(await axe(dialog)).toHaveNoViolations()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(languageManifest(controls.db)?.version).toBe(1)
    expect(within(await appsList()).getByRole('listitem', { name: 'The Fox' })).toBeInTheDocument()
  })

  it('removes an app after the confirm: it shows in "Removed" with Re-add, which gets focus (AC4)', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'user' })
    await userEvent.click(within(await row('The Fox')).getByRole('button', { name: 'Remove The Fox' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    const removed = await screen.findByRole('list', { name: 'Removed apps' })
    const reAdd = within(removed).getByRole('button', { name: 'Re-add The Fox' })
    expect(within(await appsList()).queryByRole('listitem', { name: 'The Fox' })).not.toBeInTheDocument()
    await waitFor(() => expect(reAdd).toHaveFocus())
  })

  it('re-adds a removed app: it is back in the list, on (AC4)', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'user', seed: withOverride('en', 'word-garden:the-fox', { state: 'removed' }) })
    await userEvent.click(within(await screen.findByRole('list', { name: 'Removed apps' })).getByRole('button', { name: 'Re-add The Fox' }))
    const fox = within(await row('The Fox'))
    expect(fox.getByRole('switch', { name: 'Show The Fox' })).toBeChecked()
    expect(screen.queryByRole('list', { name: 'Removed apps' })).not.toBeInTheDocument()
    await waitFor(() => expect(fox.getByRole('button', { name: 'Remove The Fox' })).toHaveFocus())
  })

  it('undoes the change on screen and shows the error when the save fails (AC10)', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    const toggle = within(await row('The Fox')).getByRole('switch', { name: 'Show The Fox' })
    controls.failNext('The server is down')
    await userEvent.click(toggle)
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save the change, so it was undone: The server is down")
    expect(within(await row('The Fox')).getByRole('switch', { name: 'Show The Fox' })).toBeChecked()
    expect(within(await row('The Fox')).getByText('Visible')).toBeInTheDocument()
    expect(languageManifest(controls.db)?.version).toBe(1)
  })

  it('shows the change at once, while the save runs, and ignores a second change meanwhile', async () => {
    const { api, controls } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    let release = () => undefined as void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const setState = api.languageApps.setState.bind(api.languageApps)
    jest.spyOn(api.languageApps, 'setState').mockImplementation(async (...args) => {
      await gate
      return setState(...args)
    })
    await userEvent.click(within(await row('The Fox')).getByRole('switch', { name: 'Show The Fox' }))
    expect(within(await row('The Fox')).getByText('Off')).toBeInTheDocument()
    const other = within(await row('The Lost Kite')).getByRole('switch', { name: 'Show The Lost Kite' })
    expect(other).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(other)
    release()
    await waitFor(() => expect(languageManifest(controls.db)?.version).toBe(2))
    expect(within(await row('The Lost Kite')).getByRole('switch', { name: 'Show The Lost Kite' })).toBeChecked()
  })

  it('gives contributors a read-only list: no switch, Remove or Re-add (AC11)', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'contributor', seed: withOverride('en', 'sight-words', { state: 'removed' }) })
    await appsList()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^(Remove|Re-add) / })).not.toBeInTheDocument()
  })

  it('has no accessibility violations with the controls, an off app and a removed app (AC13)', async () => {
    const seed = withOverride('en', 'sight-words', { state: 'removed' })
    seed.languageAppOverrides.push({ langCode: 'en', appKey: 'word-garden:the-fox', state: 'off', title: null, sortOrder: null, updatedBy: 'x', updatedAt: 'y' })
    const { container } = renderApp({ url: '/languages/en', signedInAs: 'user', seed })
    await screen.findByRole('list', { name: 'Removed apps' })
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('LanguageAppsTab: a view of the language manifest (Git Issue 124)', () => {
  it('names the language manifest the list is, its version and state, and links it on the Manifests page', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'contributor' })
    expect(await screen.findByText(/These apps are the language manifest, version 1, Production\./)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open in Manifests' })).toHaveAttribute('href', `/manifests/${languageManifest(controls.db)?.id ?? ''}`)
  })

  it('gives editors no controls while the manifest is in QA, and says why', async () => {
    renderApp({ url: '/languages/haitian-creole', signedInAs: 'user' })
    expect(await screen.findByRole('note')).toHaveTextContent("This language's manifest is in QA, so its apps can't be changed here.")
    expect(screen.getByText(/version 1, QA\./)).toBeInTheDocument()
    await appsList()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^(Remove|Edit title|Move) / })).not.toBeInTheDocument()
  })

  it('lists the apps of an API from before manifest states: no state word, no QA lock', async () => {
    // Haitian Creole's manifest is in QA in the seed; an older API names only its id and version.
    const { api } = createMockApi({ signedInAs: 'user' })
    const older = {
      ...api,
      languageApps: {
        ...api.languageApps,
        list: async (code: string) => {
          const answer = await api.languageApps.list(code)
          return { ...answer, manifest: answer.manifest ? { ...answer.manifest, state: null } : null }
        },
      },
    }
    renderAppWithApi(older, { url: '/languages/haitian-creole' })
    expect(await screen.findByText(/These apps are the language manifest, version 1\./)).toBeInTheDocument()
    await appsList()
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
    expect(screen.queryByText(/Production|Development|, QA/)).not.toBeInTheDocument()
    expect(screen.getAllByRole('switch').length).toBeGreaterThan(0)
  })

  it('shows a removed app with its default title, and re-adds it at the end with it', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'user', seed: withOverride('en', 'word-garden:the-fox', { title: 'Mbweha' }) })
    await userEvent.click(within(await row('Mbweha')).getByRole('button', { name: 'Remove Mbweha' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('it comes back at the end with its default title')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove' }))
    const removed = await screen.findByRole('list', { name: 'Removed apps' })
    await userEvent.click(within(removed).getByRole('button', { name: 'Re-add The Fox' }))
    await waitFor(() => expect(appItems(screen.getByRole('list', { name: 'Apps in order' })).at(-1)).toHaveAttribute('aria-label', 'The Fox'))
    expect(within(await row('The Fox')).getByText('Default title')).toBeInTheDocument()
  })
})

describe('LanguageAppsTab: rename an app and reset it (spec 024, US3)', () => {
  it('saves an edited title, trimmed, on Enter, and marks it "Edited title" (AC5)', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    await userEvent.click(within(await row('The Fox')).getByRole('button', { name: 'Edit title of The Fox' }))
    const field = screen.getByRole('textbox', { name: 'Title of The Fox' })
    expect(field).toHaveFocus()
    expect(field).toHaveAttribute('maxlength', '200')
    await userEvent.clear(field)
    await userEvent.type(field, '  Mbweha {Enter}')
    const fox = within(await row('Mbweha'))
    expect(fox.getByText('Edited title (default: The Fox)')).toBeInTheDocument()
    await waitFor(() => expect(game(controls.db, 'word-garden:the-fox')?.title).toBe('Mbweha'))
    await waitFor(() => expect(fox.getByRole('button', { name: 'Edit title of Mbweha' })).toHaveFocus())
  })

  it('saves when the field loses focus', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    await userEvent.click(within(await row('The Fox')).getByRole('button', { name: 'Edit title of The Fox' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Title of The Fox' }), '!')
    await userEvent.tab()
    expect(await row('The Fox!')).toBeInTheDocument()
    await waitFor(() => expect(game(controls.db, 'word-garden:the-fox')?.title).toBe('The Fox!'))
  })

  it('restores the default title when the field is emptied (AC5)', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user', seed: withOverride('en', 'word-garden:the-fox', { title: 'Mbweha' }) })
    await userEvent.click(within(await row('Mbweha')).getByRole('button', { name: 'Edit title of Mbweha' }))
    await userEvent.clear(screen.getByRole('textbox', { name: 'Title of Mbweha' }))
    await userEvent.keyboard('{Enter}')
    expect(within(await row('The Fox')).getByText('Default title')).toBeInTheDocument()
    await waitFor(() => expect(game(controls.db, 'word-garden:the-fox')?.title).toBeNull())
  })

  it('cancels on Escape and sends nothing; an unchanged title sends nothing either', async () => {
    const { api } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    const setTitle = jest.spyOn(api.languageApps, 'setTitle')
    await userEvent.click(within(await row('The Fox')).getByRole('button', { name: 'Edit title of The Fox' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Title of The Fox' }), 'xyz{Escape}')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(within(await row('The Fox')).getByRole('button', { name: 'Edit title of The Fox' })).toHaveFocus()
    await userEvent.click(within(await row('The Fox')).getByRole('button', { name: 'Edit title of The Fox' }))
    await userEvent.keyboard('{Enter}')
    expect(setTitle).not.toHaveBeenCalled()
  })

  it('resets an app that is off with an edited title: on, its default title, in its place (AC5, Git Issue 124)', async () => {
    const { controls } = renderApp({
      url: '/languages/en',
      signedInAs: 'user',
      seed: withOverride('en', 'word-garden:the-fox', { state: 'off', title: 'Mbweha', sortOrder: 1 }),
    })
    // An app on with its default title has no Reset, whatever its place.
    expect(within(await row('The Lost Kite')).queryByRole('button', { name: /^Reset/ })).toBeNull()
    await userEvent.click(within(await row('Mbweha')).getByRole('button', { name: 'Reset Mbweha' }))
    const fox = within(await row('The Fox'))
    expect(fox.getByText('Default title')).toBeInTheDocument()
    expect(fox.getByRole('switch', { name: 'Show The Fox' })).toBeChecked()
    await waitFor(() => expect(game(controls.db, 'word-garden:the-fox')).toMatchObject({ enabled: true, title: null }))
    expect(languageManifest(controls.db)?.entries[0]?.appKey).toBe('word-garden:the-fox')
    await waitFor(() => expect(fox.getByRole('button', { name: 'Edit title of The Fox' })).toHaveFocus())
  })

  it('puts the old title back and shows the error when the save fails (AC10)', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    await userEvent.click(within(await row('The Fox')).getByRole('button', { name: 'Edit title of The Fox' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Title of The Fox' }), '!')
    controls.failNext('Title refused')
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Title refused')
    expect(within(await row('The Fox')).getByText('Default title')).toBeInTheDocument()
  })

  it('gives contributors no title field and no Reset (AC11)', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'contributor', seed: withOverride('en', 'word-garden:the-fox', { title: 'Mbweha' }) })
    await row('Mbweha')
    expect(screen.queryByRole('button', { name: /^(Edit title|Reset) / })).not.toBeInTheDocument()
  })

  it('has no accessibility violations while a title is edited (AC13)', async () => {
    const { container } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    await userEvent.click(within(await row('The Fox')).getByRole('button', { name: 'Edit title of The Fox' }))
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('LanguageAppsTab: reorder apps (spec 024, US4)', () => {
  const order = async () => appItems(await appsList()).map((li) => li.getAttribute('aria-label'))
  const EN = ['Feed The Monster', 'Sight Words', 'The Big Tree', 'The Fox', 'The Lost Kite']

  it('moves an app down with one order call naming every app not removed, announces it and keeps focus (AC6)', async () => {
    const { api, controls } = renderApp({
      url: '/languages/en',
      signedInAs: 'user',
      seed: withOverride('en', 'sight-words', { state: 'removed' }),
    })
    const setOrder = jest.spyOn(api.languageApps, 'setOrder')
    await userEvent.click(within(await row('Feed The Monster')).getByRole('button', { name: 'Move Feed The Monster down' }))
    expect(await order()).toEqual(['The Big Tree', 'Feed The Monster', 'The Fox', 'The Lost Kite'])
    expect(screen.getByRole('status', { name: 'App order' })).toHaveTextContent('Moved Feed The Monster to position 2 of 4.')
    await waitFor(() => expect(setOrder).toHaveBeenCalledTimes(1))
    expect(setOrder).toHaveBeenCalledWith('en', ['word-garden:big-tree', 'feed-the-monster', 'word-garden:the-fox', 'story-reader:lost-kite'])
    await waitFor(() => expect(within(screen.getByRole('listitem', { name: 'Feed The Monster' })).getByRole('button', { name: 'Move Feed The Monster down' })).toHaveFocus())
    expect(languageManifest(controls.db)?.entries.map((e) => e.appKey)).toEqual(['word-garden:big-tree', 'feed-the-monster', 'word-garden:the-fox', 'story-reader:lost-kite'])
  })

  it('moves an app up, by keyboard alone (AC6, SC-002)', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'user' })
    within(await row('The Fox')).getByRole('button', { name: 'Move The Fox up' }).focus()
    await userEvent.keyboard('{Enter}')
    expect(await order()).toEqual(['Feed The Monster', 'Sight Words', 'The Fox', 'The Big Tree', 'The Lost Kite'])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move The Fox up' })).toHaveFocus())
    await userEvent.keyboard('{Enter}')
    expect(await order()).toEqual(['Feed The Monster', 'The Fox', 'Sight Words', 'The Big Tree', 'The Lost Kite'])
  })

  it('makes Move up unavailable on the first app and Move down on the last', async () => {
    const { api } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    const setOrder = jest.spyOn(api.languageApps, 'setOrder')
    const up = within(await row('Feed The Monster')).getByRole('button', { name: 'Move Feed The Monster up' })
    const down = within(await row('The Lost Kite')).getByRole('button', { name: 'Move The Lost Kite down' })
    expect(up).toHaveAttribute('aria-disabled', 'true')
    expect(down).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(up)
    await userEvent.click(down)
    expect(setOrder).not.toHaveBeenCalled()
    expect(await order()).toEqual(EN)
  })

  it('moves an app by dragging it onto another row, in one order call (AC6)', async () => {
    const { api } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    const setOrder = jest.spyOn(api.languageApps, 'setOrder')
    const from = await row('Feed The Monster')
    const onto = await row('The Fox')
    expect(from).toHaveAttribute('draggable', 'true')
    // user-event has no drag and drop; these are the browser's own drag events (Constitution III allows fireEvent then).
    const dataTransfer = { setData: jest.fn(), effectAllowed: '' }
    fireEvent.dragStart(from, { dataTransfer })
    fireEvent.dragOver(onto, { dataTransfer })
    fireEvent.drop(onto, { dataTransfer })
    fireEvent.dragEnd(from, { dataTransfer })
    expect(await order()).toEqual(['Sight Words', 'The Big Tree', 'The Fox', 'Feed The Monster', 'The Lost Kite'])
    await waitFor(() => expect(setOrder).toHaveBeenCalledTimes(1))
    expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', 'feed-the-monster')
  })

  it('puts the old order back and shows the error when the save fails (AC10)', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    const down = within(await row('Feed The Monster')).getByRole('button', { name: 'Move Feed The Monster down' })
    controls.failNext('Order refused')
    await userEvent.click(down)
    expect(await screen.findByRole('alert')).toHaveTextContent('Order refused')
    expect(await order()).toEqual(EN)
    expect(screen.getByRole('status', { name: 'App order' })).toHaveTextContent('')
  })

  it('gives contributors no Move buttons and no dragging (AC11)', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'contributor' })
    const fox = await row('The Fox')
    expect(within(fox).queryByRole('button', { name: /^Move / })).toBeNull()
    expect(fox).not.toHaveAttribute('draggable')
  })

  it('gives removed apps no place in the order: no Move buttons in "Removed"', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'user', seed: withOverride('en', 'sight-words', { state: 'removed' }) })
    const removed = await screen.findByRole('list', { name: 'Removed apps' })
    expect(within(removed).queryByRole('button', { name: /^Move / })).toBeNull()
  })
})

describe('LanguageAppsTab: Reset when a call fails (spec 024, T010)', () => {
  const seed = () => withOverride('en', 'word-garden:the-fox', { state: 'off', title: 'Mbweha' })

  it('shows the reset at once, before the API answers (FR-017)', async () => {
    const { api } = renderApp({ url: '/languages/en', signedInAs: 'user', seed: seed() })
    let release = () => undefined as void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const reset = api.languageApps.reset.bind(api.languageApps)
    jest.spyOn(api.languageApps, 'reset').mockImplementation(async (...args) => {
      await gate
      return reset(...args)
    })
    await userEvent.click(within(await row('Mbweha')).getByRole('button', { name: 'Reset Mbweha' }))
    const fox = within(screen.getByRole('listitem', { name: 'The Fox' }))
    expect(fox.getByText('Default title')).toBeInTheDocument()
    expect(fox.getByText('Visible')).toBeInTheDocument()
    release()
    await waitFor(() => expect(fox.getByRole('button', { name: 'Edit title of The Fox' })).toHaveFocus())
  })

  it('undoes the reset on screen and shows the error when the reset fails (AC10)', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user', seed: seed() })
    const reset = within(await row('Mbweha')).getByRole('button', { name: 'Reset Mbweha' })
    controls.failNext('Reset refused')
    await userEvent.click(reset)
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save the change, so it was undone: Reset refused")
    expect(await row('Mbweha')).toBeInTheDocument()
    expect(languageManifest(controls.db)?.version).toBe(1)
  })

  it('keeps a reset the server made when reading the list afterwards fails, and does not say it was undone (SC-003)', async () => {
    const { api, controls } = renderApp({ url: '/languages/en', signedInAs: 'user', seed: seed() })
    await row('Mbweha')
    const list = api.languageApps.list.bind(api.languageApps)
    jest.spyOn(api.languageApps, 'list').mockRejectedValueOnce(new Error('Network blip')).mockImplementation(list)
    await userEvent.click(within(await row('Mbweha')).getByRole('button', { name: 'Reset Mbweha' }))
    // The read failed: a load failure, not "undone".
    const retry = await screen.findByRole('button', { name: 'Try again loading the apps' })
    expect(screen.getByText('Network blip')).toBeInTheDocument()
    expect(screen.queryByText(/so it was undone/)).not.toBeInTheDocument()
    expect(game(controls.db, 'word-garden:the-fox')).toMatchObject({ enabled: true, title: null })
    await userEvent.click(retry)
    expect(within(await row('The Fox')).getByText('Default title')).toBeInTheDocument()
  })
})

describe('LanguageAppsTab: the switch label (spec 024, T011)', () => {
  it('shows the first word of the switch name as its visible label (WCAG 2.5.3)', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'user' })
    const fox = await row('The Fox')
    const toggle = within(fox).getByRole('switch', { name: 'Show The Fox' })
    const label = toggle.closest('label')
    expect(label).not.toBeNull()
    expect(label).toHaveTextContent(/^Show$/)
  })
})

describe('LanguageAppsTab: focus while a save runs (spec 024, T012)', () => {
  /** Holds the API's state and order calls until `release()`. */
  function hold(api: ReturnType<typeof renderApp>['api']) {
    let release = () => undefined as void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const setOrder = api.languageApps.setOrder.bind(api.languageApps)
    const setState = api.languageApps.setState.bind(api.languageApps)
    jest.spyOn(api.languageApps, 'setOrder').mockImplementation(async (...args) => {
      await gate
      return setOrder(...args)
    })
    jest.spyOn(api.languageApps, 'setState').mockImplementation(async (...args) => {
      await gate
      return setState(...args)
    })
    return () => release()
  }

  it('keeps focus on Move down while the order is saved, not only after (US4-4)', async () => {
    const { api } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    const release = hold(api)
    await userEvent.click(within(await row('Feed The Monster')).getByRole('button', { name: 'Move Feed The Monster down' }))
    expect(screen.getByRole('button', { name: 'Move Feed The Monster down' })).toHaveFocus()
    release()
    await waitFor(() => expect(api.languageApps.setOrder).toHaveBeenCalledTimes(1))
    expect(screen.getByRole('button', { name: 'Move Feed The Monster down' })).toHaveFocus()
  })

  it('puts focus on Re-add as soon as a removed app shows in "Removed"', async () => {
    const { api } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    const release = hold(api)
    await userEvent.click(within(await row('The Fox')).getByRole('button', { name: 'Remove The Fox' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Re-add The Fox' })).toHaveFocus())
    release()
  })

  it('puts a removed app back with the error and focus on Remove when the save fails (AC10)', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    await userEvent.click(within(await row('The Fox')).getByRole('button', { name: 'Remove The Fox' }))
    const dialog = await screen.findByRole('alertdialog')
    controls.failNext('Remove refused')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Remove refused')
    expect(screen.queryByRole('list', { name: 'Removed apps' })).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Remove The Fox' })).toHaveFocus())
  })

  it('keeps a removed app in "Removed" with the error and focus on Re-add when re-adding fails (AC10)', async () => {
    const { controls } = renderApp({ url: '/languages/en', signedInAs: 'user', seed: withOverride('en', 'word-garden:the-fox', { state: 'removed' }) })
    const reAdd = within(await screen.findByRole('list', { name: 'Removed apps' })).getByRole('button', { name: 'Re-add The Fox' })
    controls.failNext('Re-add refused')
    await userEvent.click(reAdd)
    expect(await screen.findByRole('alert')).toHaveTextContent('Re-add refused')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Re-add The Fox' })).toHaveFocus())
    expect(within(await appsList()).queryByRole('listitem', { name: 'The Fox' })).not.toBeInTheDocument()
  })
})

describe('LanguageAppsTab: the language goes away or changes (spec 024, T013)', () => {
  it('says the language no longer exists when the app list answers 404', async () => {
    const { api } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    jest.spyOn(api.languageApps, 'list').mockRejectedValue(new ApiError('Language "en" not found', 404))
    expect(await screen.findByText(/This language no longer exists/)).toBeInTheDocument()
    expect(within(screen.getByRole('tabpanel')).getByRole('link', { name: 'All languages' })).toHaveAttribute('href', '/languages')
    expect(screen.queryByRole('button', { name: 'Try again loading the apps' })).not.toBeInTheDocument()
  })

  it("never shows one language's save on another language's page", async () => {
    const { api, router } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    let release = () => undefined as void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const setState = api.languageApps.setState.bind(api.languageApps)
    jest.spyOn(api.languageApps, 'setState').mockImplementation(async (...args) => {
      await gate
      return setState(...args)
    })
    await userEvent.click(within(await row('The Fox')).getByRole('switch', { name: 'Show The Fox' }))
    await router.navigate('/languages/sw')
    expect(await screen.findByRole('heading', { level: 1, name: 'Swahili' })).toBeInTheDocument()
    await waitFor(() => expect(appItems(screen.getByRole('list', { name: 'Apps in order' }))).toHaveLength(2))
    release()
    await waitFor(() => expect(api.languageApps.setState).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(appItems(screen.getByRole('list', { name: 'Apps in order' })).map((li) => li.getAttribute('aria-label'))).toEqual(['Feed The Monster', 'The Fox'])
  })
})

describe('LanguageAppsTab: drag and drop edge cases (spec 024, T014)', () => {
  const order = async () => appItems(await appsList()).map((li) => li.getAttribute('aria-label'))
  const dataTransfer = () => ({ setData: jest.fn(), effectAllowed: '' })

  it('moves an app up by dropping it on a row above', async () => {
    const { api } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    const setOrder = jest.spyOn(api.languageApps, 'setOrder')
    const from = await row('The Lost Kite')
    const onto = await row('Sight Words')
    const dt = dataTransfer()
    fireEvent.dragStart(from, { dataTransfer: dt })
    fireEvent.dragOver(onto, { dataTransfer: dt })
    fireEvent.drop(onto, { dataTransfer: dt })
    fireEvent.dragEnd(from, { dataTransfer: dt })
    expect(await order()).toEqual(['Feed The Monster', 'The Lost Kite', 'Sight Words', 'The Big Tree', 'The Fox'])
    await waitFor(() => expect(setOrder).toHaveBeenCalledTimes(1))
  })

  it('sends nothing when an app is dropped on its own row', async () => {
    const { api } = renderApp({ url: '/languages/en', signedInAs: 'user' })
    const setOrder = jest.spyOn(api.languageApps, 'setOrder')
    const fox = await row('The Fox')
    const dt = dataTransfer()
    fireEvent.dragStart(fox, { dataTransfer: dt })
    fireEvent.dragOver(fox, { dataTransfer: dt })
    fireEvent.drop(fox, { dataTransfer: dt })
    fireEvent.dragEnd(fox, { dataTransfer: dt })
    expect(setOrder).not.toHaveBeenCalled()
  })

  it('does not make a row draggable while its title is edited', async () => {
    renderApp({ url: '/languages/en', signedInAs: 'user' })
    await userEvent.click(within(await row('The Fox')).getByRole('button', { name: 'Edit title of The Fox' }))
    expect(await row('The Fox')).not.toHaveAttribute('draggable')
    expect(await row('The Lost Kite')).toHaveAttribute('draggable', 'true')
  })
})

describe('LanguageAppsTab: play a draft (Git Issue 57)', () => {
  it('gives every staff role "Play draft" on each game that is not removed, in QA too, and opens the game', async () => {
    const seed = withOverride('en', 'word-garden:the-fox', { state: 'removed' })
    const [app] = seed.apps
    if (!app) throw new Error('the seed has no schema app')
    app.engineSlug = 'feed-the-monster'
    const { api, controls } = createMockApi({ signedInAs: 'contributor', seed })
    await api.languageApps.list('en')
    const manifest = languageManifest(controls.db)
    if (!manifest) throw new Error('no language manifest')
    manifest.state = 'qa'
    renderAppWithApi(api, { url: '/languages/en' })
    const list = await appsList()
    expect(within(list).getAllByRole('button', { name: /^Play draft of / })).toHaveLength(appItems(list).length)
    expect(within(await screen.findByRole('list', { name: 'Removed apps' })).queryByRole('button')).not.toBeInTheDocument()
    await userEvent.click(within(list).getByRole('button', { name: 'Play draft of Feed The Monster' }))
    const dialog = within(await screen.findByRole('dialog'))
    expect(await dialog.findByTitle('Preview: Feed The Monster — English')).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(within(list).getByRole('button', { name: 'Play draft of Feed The Monster' })).toHaveFocus()
  })
})
