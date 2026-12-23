import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type ActivityLangDetail, type LanguageAppAssetCheck, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { defaultSeed } from '@/shared/api/mock/seed'
import { renderSection } from '@/test/renderSection'

import { ActivityLibraryPage } from './ActivityLibraryPage'

const routes = [{ path: '/activity-library', element: <ActivityLibraryPage /> }]

function render(url = '/activity-library', role: Role = 'contributor', mock = createMockApi({ signedInAs: role })) {
  return renderSection(routes, { url, role, mock, picker: false })
}

const tree = () => screen.getByRole('region', { name: 'Games' })
/** The tree item whose link is `name`, inside `scope`. */
const item = (name: string, scope: HTMLElement = tree()) => {
  const link = within(scope).getAllByRole('link', { name }).at(0)
  const li = link?.closest('li')
  if (!li) throw new Error(`no tree item ${name}`)
  return li
}

describe('ActivityLibraryPage: the tree (Git Issue #46, US1)', () => {
  it('shows every engine by title with its kind and versions, a game’s languages and a book player’s books and their languages', async () => {
    render()
    expect(await screen.findByRole('heading', { level: 1, name: 'Activity library' })).toBeInTheDocument()
    await screen.findByRole('region', { name: 'Games' })
    const engines = within(tree()).getByRole('list', { name: 'Engines' })
    const titles = within(engines)
      .getAllByRole('listitem')
      .filter((li) => li.parentElement === engines)
      .map((li) => within(li).getAllByRole('link')[0]?.textContent)
    expect(titles).toEqual(['Feed The Monster', 'number-hop', 'Sight Words', 'Story Reader', 'Word Garden'])

    const ftm = item('Feed The Monster')
    expect(ftm).toHaveTextContent('Game')
    expect(ftm).toHaveTextContent('v2 · 2 versions')
    const ftmLanguages = within(ftm).getByRole('list', { name: 'Languages of Feed The Monster' })
    expect(within(ftmLanguages).getAllByRole('link').map((a) => a.textContent)).toEqual([
      'English (en)',
      'Haitian Creole (haitian-creole)',
      'Hindi (hi)',
      'Swahili (sw)',
    ])
    expect(item('English (en)', ftmLanguages)).toHaveTextContent('v2 · 2 versions')

    const garden = item('Word Garden')
    expect(garden).toHaveTextContent('Book player')
    const books = within(garden).getByRole('list', { name: 'Books of Word Garden' })
    expect(within(books).getAllByRole('link', { name: /^The / }).map((a) => a.textContent)).toEqual(['The Big Tree', 'The Fox'])
    const fox = within(item('The Fox', books)).getByRole('list', { name: 'Languages of The Fox' })
    expect(within(fox).getAllByRole('link').map((a) => a.textContent)).toEqual(['English (en)', 'Swahili (sw)'])
  })

  it('lists a reserved engine or book that has no record and no upload as not set up, with no versions', async () => {
    render()
    await screen.findByRole('region', { name: 'Games' })
    expect(item('number-hop')).toHaveTextContent('Not set up')
    expect(item('number-hop')).toHaveTextContent('No versions')
    const moon = item('moon-song', item('Story Reader'))
    expect(moon).toHaveTextContent('Not set up')
    expect(moon).toHaveTextContent('No versions')
  })

  it('says so when nothing is uploaded or reserved', async () => {
    const mock = createMockApi({ signedInAs: 'contributor', seed: { ...defaultSeed(), engineSlugs: [], engines: [], cores: [], items: [] } })
    render('/activity-library', 'contributor', mock)
    expect(await screen.findByText('Nothing is uploaded or reserved yet.')).toBeInTheDocument()
  })

  it('shows why the list failed to load, and loads it on "Try again"', async () => {
    const user = userEvent.setup()
    const mock = createMockApi({ signedInAs: 'contributor' })
    jest.spyOn(mock.api.activityLibrary, 'tree').mockRejectedValueOnce(new ApiError('Database unavailable', 500))
    render('/activity-library', 'contributor', mock)
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the activity library: Database unavailable")
    await user.click(screen.getByRole('button', { name: 'Try again: load the activity library' }))
    expect(await screen.findByRole('region', { name: 'Games' })).toBeInTheDocument()
  })

  it('keeps the pick in the address and marks it in the tree; an address with a pick opens it', async () => {
    const user = userEvent.setup()
    const { router } = render()
    await screen.findByRole('region', { name: 'Games' })
    expect(screen.getByRole('complementary', { name: 'Details' })).toHaveTextContent('Pick a game, a book or a language to see its details.')
    await user.click(within(tree()).getByRole('link', { name: 'Word Garden' }))
    await waitFor(() => expect(router.state.location.search).toBe('?engine=word-garden'))
    expect(within(tree()).getByRole('link', { name: 'Word Garden' })).toHaveAttribute('aria-current', 'true')

    const sw = within(item('Feed The Monster')).getByRole('link', { name: 'Swahili (sw)' })
    await user.click(sw)
    await waitFor(() => expect(router.state.location.search).toBe('?engine=feed-the-monster&language=sw'))
    expect(sw).toHaveAttribute('aria-current', 'true')
    expect(within(tree()).getByRole('link', { name: 'Word Garden' })).not.toHaveAttribute('aria-current')
  })

  it('moves focus to the picked node\'s heading once its details load, after a pick in the tree', async () => {
    const user = userEvent.setup()
    render()
    await screen.findByRole('region', { name: 'Games' })
    await user.click(within(tree()).getByRole('link', { name: 'Word Garden' }))
    expect(await within(details()).findByRole('heading', { level: 2, name: 'Word Garden' })).toHaveFocus()
    await user.click(within(item('Feed The Monster')).getByRole('link', { name: 'Swahili (sw)' }))
    await waitFor(() => expect(within(details()).getByRole('heading', { level: 2, name: /Swahili/ })).toHaveFocus())
  })

  it('keeps focus on the picked link while the new details load, not on the previous node\'s heading', async () => {
    const user = userEvent.setup()
    const mock = createMockApi({ signedInAs: 'contributor' })
    render('/activity-library', 'contributor', mock)
    await screen.findByRole('region', { name: 'Games' })
    await user.click(within(tree()).getByRole('link', { name: 'Word Garden' }))
    expect(await within(details()).findByRole('heading', { level: 2, name: 'Word Garden' })).toHaveFocus()
    const load = mock.api.activityLibrary.engine.bind(mock.api.activityLibrary)
    let finish: () => void = () => undefined
    jest.spyOn(mock.api.activityLibrary, 'engine').mockImplementationOnce((slug) => new Promise((resolve) => (finish = () => resolve(load(slug)))))
    const ftm = within(item('Feed The Monster')).getAllByRole('link', { name: 'Feed The Monster' })[0] as HTMLElement
    await user.click(ftm)
    await waitFor(() => expect(within(details()).queryByRole('heading', { level: 2, name: 'Word Garden' })).not.toBeInTheDocument())
    expect(ftm).toHaveFocus()
    finish()
    await waitFor(() => expect(within(details()).getByRole('heading', { level: 2, name: 'Feed The Monster' })).toHaveFocus())
  })

  it('keeps focus on the picked link when its details fail or name nothing', async () => {
    const user = userEvent.setup()
    const mock = createMockApi({ signedInAs: 'contributor' })
    render('/activity-library', 'contributor', mock)
    await screen.findByRole('region', { name: 'Games' })
    await user.click(within(tree()).getByRole('link', { name: 'Word Garden' }))
    expect(await within(details()).findByRole('heading', { level: 2, name: 'Word Garden' })).toHaveFocus()
    jest.spyOn(mock.api.activityLibrary, 'engine').mockRejectedValueOnce(new ApiError('Not found', 404))
    const ftm = within(item('Feed The Monster')).getAllByRole('link', { name: 'Feed The Monster' })[0] as HTMLElement
    await user.click(ftm)
    expect(await within(details()).findByText('“feed-the-monster” isn’t in the activity library.')).toBeInTheDocument()
    expect(ftm).toHaveFocus()
  })

  it('leaves focus alone when the address opens a pick (first load)', async () => {
    render('/activity-library?engine=word-garden')
    const heading = await within(await screen.findByRole('complementary', { name: 'Details' })).findByRole('heading', { level: 2, name: 'Word Garden' })
    expect(heading).not.toHaveFocus()
  })

  it('scrolls the picked node\'s heading into view when the tree and the details are stacked (narrow screens)', async () => {
    const user = userEvent.setup()
    const scrollIntoView = jest.fn()
    const original = { matchMedia: window.matchMedia, scroll: Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView') }
    // Every max-width query matches: the layout below `lg`, where the tree and the details are stacked.
    window.matchMedia = ((query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView })
    try {
      render()
      await screen.findByRole('region', { name: 'Games' })
      await user.click(within(tree()).getByRole('link', { name: 'Word Garden' }))
      const heading = await within(details()).findByRole('heading', { level: 2, name: 'Word Garden' })
      await waitFor(() => expect(heading).toHaveFocus())
      expect(scrollIntoView).toHaveBeenCalledTimes(1)
      expect(scrollIntoView.mock.contexts[0]).toBe(heading)
    } finally {
      window.matchMedia = original.matchMedia
      if (original.scroll) Object.defineProperty(Element.prototype, 'scrollIntoView', original.scroll)
      else Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    }
  })

  it('offers no control that changes data, for any role', async () => {
    for (const role of ['admin', 'user', 'contributor'] as const) {
      const view = render('/activity-library', role)
      await screen.findByRole('region', { name: 'Games' })
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
      view.unmount()
    }
  })

  it('has no accessibility violations', async () => {
    const { container } = render()
    await screen.findByRole('region', { name: 'Games' })
    expect(await axe(container)).toHaveNoViolations()
  })
})

const details = () => screen.getByRole('complementary', { name: 'Details' })
const rule = (key: string, minCount: number) => ({ key, label: `Rule ${key}`, assetType: 'word' as const, filter: {}, minCount, allMustPass: false, validations: [] })

/** A mock where an admin saved Word Garden's list (2 rules) and The Fox's own list (1 rule). */
async function withLists() {
  const mock = createMockApi({ signedInAs: 'admin' })
  await mock.api.requirements.save({ engineSlug: 'word-garden', coreSlug: null }, { note: 'first', rules: [rule('a', 2), rule('b', 1)], baseRevision: null })
  await mock.api.requirements.save({ engineSlug: 'word-garden', coreSlug: 'the-fox' }, { note: 'book', rules: [rule('c', 1)], baseRevision: null })
  return mock
}

const part = (name: string) => within(details()).getByRole('region', { name })
const rowsOf = (region: HTMLElement) => within(region).getAllByRole('row').slice(1)

describe('ActivityLibraryPage: an engine (Git Issue #46, US2)', () => {
  it('shows an engine’s settings, its versions newest first with the newest marked, and its list in force', async () => {
    render('/activity-library?engine=word-garden', 'admin', await withLists())
    await screen.findByRole('complementary', { name: 'Details' })
    expect(await within(details()).findByRole('heading', { level: 2, name: 'Word Garden' })).toBeInTheDocument()
    const settings = part('Settings')
    expect(settings).toHaveTextContent('Screen orientationlandscape')
    expect(settings).toHaveTextContent('User typechild')
    expect(settings).toHaveTextContent('Offline playCan be played offline')
    expect(settings).toHaveTextContent('https://wg.example.org/{book}/?cr_lang={lang}')
    expect(part('Requirements')).toHaveTextContent('Version 1, saved by an admin, 2 rules')
    expect(within(part('Requirements')).getByRole('link', { name: 'Requirement versions' })).toHaveAttribute(
      'href',
      '/inventory/requirements/word-garden/versions',
    )
    expect(within(details()).getByRole('link', { name: 'Content versions' })).toHaveAttribute('href', '/inventory')
  })

  it('lists every engine version, newest first, and marks none as what the next Publish uses (Git Issue 148, US3)', async () => {
    render('/activity-library?engine=feed-the-monster')
    const versions = await within(await screen.findByRole('complementary', { name: 'Details' })).findByRole('region', { name: 'Engine versions' })
    const rows = rowsOf(versions)
    // Publish ships the versions the language manifests pin, not the newest (the API's Git Issue 121).
    expect(rows.map((row) => within(row).getAllByRole('cell')[0]?.textContent)).toEqual(['v2', 'v1'])
    expect(versions).not.toHaveTextContent('Next Publish')
    expect(rows[0]).toHaveTextContent('Faster boot on low-end devices')
    expect(rows[0]).toHaveTextContent('18.3 MB')
  })

  it('says when an engine has no requirements list in use', async () => {
    render('/activity-library?engine=feed-the-monster')
    await screen.findByRole('complementary', { name: 'Details' })
    await within(details()).findByRole('heading', { level: 2, name: 'Feed The Monster' })
    expect(part('Requirements')).toHaveTextContent('No requirements list in use.')
  })

  it('says a reserved engine’s settings come with its first upload', async () => {
    render('/activity-library?engine=number-hop')
    await screen.findByRole('complementary', { name: 'Details' })
    await within(details()).findByRole('heading', { level: 2, name: 'number-hop' })
    expect(part('Settings')).toHaveTextContent('Not set up yet: its settings are set on its first upload.')
    expect(part('Engine versions')).toHaveTextContent('No versions.')
  })

  it('says when the engine in the address isn’t in the activity library', async () => {
    render('/activity-library?engine=nope')
    expect(await within(await screen.findByRole('complementary', { name: 'Details' })).findByText('“nope” isn’t in the activity library.')).toBeInTheDocument()
  })

  it('treats the API\'s 400 for an engine in the address like a 404: not in the library, and no "Try again"', async () => {
    const mock = createMockApi({ signedInAs: 'contributor' })
    jest.spyOn(mock.api.activityLibrary, 'engine').mockRejectedValue(new ApiError('Invalid engine slug', 400))
    render('/activity-library?engine=Bad%20Slug', 'contributor', mock)
    expect(await within(await screen.findByRole('complementary', { name: 'Details' })).findByText('“Bad Slug” isn’t in the activity library.')).toBeInTheDocument()
    expect(within(details()).queryByRole('button', { name: 'Try again: load the details' })).not.toBeInTheDocument()
  })

  it('shows why a detail failed to load, and loads it on "Try again"', async () => {
    const user = userEvent.setup()
    const mock = createMockApi({ signedInAs: 'contributor' })
    jest.spyOn(mock.api.activityLibrary, 'engine').mockRejectedValueOnce(new ApiError('Timed out', 503))
    render('/activity-library?engine=word-garden', 'contributor', mock)
    expect(await within(await screen.findByRole('complementary', { name: 'Details' })).findByRole('alert')).toHaveTextContent(
      "Couldn't load the details: Timed out",
    )
    await user.click(within(details()).getByRole('button', { name: 'Try again: load the details' }))
    expect(await within(details()).findByRole('heading', { level: 2, name: 'Word Garden' })).toBeInTheDocument()
  })
})

describe('ActivityLibraryPage: a book (Git Issue #46, US3)', () => {
  it('shows a book’s core versions and its own list, applied on top of the game’s', async () => {
    render('/activity-library?engine=word-garden&book=the-fox', 'admin', await withLists())
    await screen.findByRole('complementary', { name: 'Details' })
    expect(await within(details()).findByRole('heading', { level: 2, name: 'The Fox' })).toBeInTheDocument()
    expect(details()).toHaveTextContent('A book of Word Garden')
    const requirements = part('Requirements')
    expect(requirements).toHaveTextContent('Its own list: Version 1, saved by an admin, 1 rule. It applies on top of the game’s list.')
    expect(requirements).toHaveTextContent('The game’s list: Version 1, saved by an admin, 2 rules')
    expect(within(requirements).getByRole('link', { name: 'Requirement versions' })).toHaveAttribute(
      'href',
      '/inventory/requirements/word-garden/versions?book=the-fox',
    )
    expect(rowsOf(part('Book versions'))).toHaveLength(1)
  })

  it('says when a book has no list of its own', async () => {
    render('/activity-library?engine=word-garden&book=big-tree', 'admin', await withLists())
    await screen.findByRole('complementary', { name: 'Details' })
    await within(details()).findByRole('heading', { level: 2, name: 'The Big Tree' })
    expect(part('Requirements')).toHaveTextContent('No list of its own: only the game’s list applies.')
  })

  it('says when the book in the address isn’t one of the game’s', async () => {
    render('/activity-library?engine=word-garden&book=nope')
    await screen.findByRole('complementary', { name: 'Details' })
    expect(await within(details()).findByText('“nope” isn’t a book of Word Garden.')).toBeInTheDocument()
  })
})

/** A language tier as the API answers it, with a check that has a failing item. */
const library: LanguageAppAssetCheck = {
  appId: 'word-garden:the-fox::sw',
  engine: 'word-garden',
  book: 'the-fox',
  title: 'The Fox',
  status: 'blocking',
  message: null,
  rules: [
    { key: 'letters', label: 'Letters with sounds', assetType: 'grapheme', needed: 20, matching: 18, passing: 17, short: 3, status: 'blocking', note: null, failing: [{ key: 'sw.grapheme.ng', text: 'ng', failed: [{ type: 'audioRequired', severity: 'blocking', measured: null }] }] },
    { key: 'words', label: 'Words', assetType: 'word', needed: 5, matching: 9, passing: 9, short: 0, status: 'complete', note: null, failing: [] },
  ],
}
const tier: ActivityLangDetail = {
  engine: { slug: 'word-garden', title: 'Word Garden', kind: 'book-player' },
  book: { slug: 'the-fox', title: 'The Fox' },
  language: { code: 'sw', displayName: 'Swahili' },
  versions: [{ id: 'l2', version: 2, versionNotes: 'New audio', size: 2048, packBytes: null, fileCount: null, hasIcon: true, uploadedBy: null, createdAt: '2026-12-01T10:00:00.000Z' }],
  app: { appKey: 'word-garden:the-fox', state: 'on', title: 'The Fox', visible: false, problems: [{ code: 'missing-icon', pack: { id: 'l2', kind: 'lang', version: 2 } }], packs: [] },
  library,
}

function renderTier(answer: Partial<ActivityLangDetail> | Error, url = '/activity-library?engine=word-garden&book=the-fox&language=sw') {
  const mock = createMockApi({ signedInAs: 'contributor' })
  const spy = jest.spyOn(mock.api.activityLibrary, 'language')
  if (answer instanceof Error) spy.mockRejectedValue(answer)
  else spy.mockResolvedValue({ ...tier, ...answer })
  return { ...render(url, 'contributor', mock), spy }
}

describe('ActivityLibraryPage: a language tier (Git Issue #46, US4)', () => {
  it('shows the tier’s versions and its app, and why the next Publish doesn’t ship it', async () => {
    const { spy } = renderTier({})
    await screen.findByRole('complementary', { name: 'Details' })
    expect(await within(details()).findByRole('heading', { level: 2, name: 'Swahili (sw)' })).toBeInTheDocument()
    expect(spy).toHaveBeenCalledWith('word-garden', 'sw', 'the-fox')
    expect(details()).toHaveTextContent('The Fox · Word Garden')
    const app = part('App')
    expect(app).toHaveTextContent('TitleThe Fox')
    expect(app).toHaveTextContent('StateOn')
    expect(app).toHaveTextContent('Next PublishDoesn’t ship it')
    expect(within(app).getByRole('list', { name: 'Problems' })).toHaveTextContent('Language pack v2 has no icon')
    expect(within(app).getByRole('link', { name: 'Swahili’s app list' })).toHaveAttribute('href', '/languages/sw')
    expect(rowsOf(part('Language versions'))).toHaveLength(1)
  })

  it('shows the library check per rule, with the failing items behind a toggle named after the rule', async () => {
    const user = userEvent.setup()
    renderTier({})
    await screen.findByRole('complementary', { name: 'Details' })
    const check = await within(details()).findByRole('region', { name: 'Library check' })
    expect(check).toHaveTextContent('Blocking')
    const rows = rowsOf(check)
    expect(rows.map((row) => within(row).getAllByRole('cell').slice(0, 7).map((c) => c.textContent))).toEqual([
      ['Letters with sounds', 'Letters', '20', '18', '17', '3', 'Blocking'],
      ['Words', 'Words', '5', '9', '9', '0', 'Complete'],
    ])
    const toggle = within(check).getByRole('button', { name: 'Show 1 failing item: Letters with sounds' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(toggle)
    expect(within(check).getByRole('button', { name: 'Hide 1 failing item: Letters with sounds' })).toHaveAttribute('aria-expanded', 'true')
    expect(check).toHaveTextContent('ng sw.grapheme.ng fails: no audio')
  })

  it.each<Role>(['contributor', 'user', 'admin'])(
    'links a %s from the tier to the language’s assets across its apps (Git Issue #75)',
    async (role) => {
      render('/activity-library?engine=feed-the-monster&language=en', role)
      await screen.findByRole('complementary', { name: 'Details' })
      await within(details()).findByRole('heading', { level: 2, name: 'English (en)' })
      expect(within(part('Library check')).getByRole('link', { name: 'English’s language assets' })).toHaveAttribute(
        'href',
        '/inventory/requirements/language-assets?language=en&engine=feed-the-monster',
      )
    },
  )

  it('has no language-assets link when the tier names nothing (Git Issue #75)', async () => {
    renderTier(new ApiError('No versions', 404), '/activity-library?engine=feed-the-monster&language=zu')
    await screen.findByRole('complementary', { name: 'Details' })
    await within(details()).findByText('No “zu” versions for this game.')
    expect(screen.queryByRole('link', { name: /language assets/ })).not.toBeInTheDocument()
  })

  it('says nothing is checked when no list is in use', async () => {
    renderTier({ library: { ...library, status: 'no-requirements', rules: [] } })
    await screen.findByRole('complementary', { name: 'Details' })
    expect(await within(details()).findByRole('region', { name: 'Library check' })).toHaveTextContent(
      'Neither the game nor this book has a requirements list in use, so nothing is checked.',
    )
  })

  it('checks the language against the lists in force when it has no app for the game (Git Issue #75, US6 AC3)', async () => {
    renderTier({ app: null, library: null })
    await screen.findByRole('complementary', { name: 'Details' })
    expect(await within(details()).findByRole('region', { name: 'App' })).toHaveTextContent('This language’s app list has no app for it.')
    expect(await within(part('Library check')).findByText('Neither the game nor this book has a requirements list in use, so nothing is checked.')).toBeInTheDocument()
  })

  it('says why the check couldn’t run', async () => {
    renderTier({ library: { ...library, status: 'check-failed', message: 'The library could not be read', rules: [] } })
    await screen.findByRole('complementary', { name: 'Details' })
    expect(await within(details()).findByRole('region', { name: 'Library check' })).toHaveTextContent(
      'The check couldn’t run: The library could not be read',
    )
  })

  it('says a tier the API has no versions for has none', async () => {
    renderTier(new ApiError('No versions', 404), '/activity-library?engine=feed-the-monster&language=zu')
    await screen.findByRole('complementary', { name: 'Details' })
    expect(await within(details()).findByText('No “zu” versions for this game.')).toBeInTheDocument()
  })

  it('reads a game’s tier from the mock, and has no accessibility violations with a tier picked', async () => {
    const { container } = render('/activity-library?engine=feed-the-monster&language=en')
    await screen.findByRole('complementary', { name: 'Details' })
    await within(details()).findByRole('heading', { level: 2, name: 'English (en)' })
    expect(part('App')).toHaveTextContent('Next PublishShips it')
    expect(part('Library check')).toHaveTextContent('The game has no requirements list in use, so nothing is checked.')
    expect(await axe(container)).toHaveNoViolations()
  })
})

/** A mock where an admin saved Feed The Monster's list (2 rules), seen by `role`. */
async function withGameList(role: Role) {
  const mock = createMockApi({ signedInAs: 'admin' })
  await mock.api.requirements.save({ engineSlug: 'feed-the-monster', coreSlug: null }, { note: '', rules: [rule('a', 2), rule('b', 0)], baseRevision: null })
  mock.controls.signInAs(role)
  return mock
}

describe('ActivityLibraryPage: checking any language (Git Issue #75, US6; decided 2026-12-15)', () => {
  it.each<Role>(['contributor', 'user', 'admin'])(
    'lets every role (%s) check a language with no versions of the game: what the game needs from its library, and what is missing',
    async (role) => {
      const user = userEvent.setup()
      render('/activity-library?engine=feed-the-monster', role, await withGameList(role))
      await screen.findByRole('complementary', { name: 'Details' })
      await within(details()).findByRole('heading', { level: 2, name: 'Feed The Monster' })
      const picker = part('Check a language')
      const select = await within(picker).findByRole('combobox', { name: 'Language to check' })
      expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual([
        'Choose a language',
        'English (en)',
        'Haitian Creole (haitian-creole)',
        'Hindi (hi)',
        'Swahili (sw)',
        'Zulu (zu)',
      ])
      expect(within(picker).queryByRole('link')).not.toBeInTheDocument()
      await user.selectOptions(select, 'zu')
      const link = within(picker).getByRole('link', { name: 'Check Zulu (zu)' })
      expect(link).toHaveAttribute('href', '/activity-library?engine=feed-the-monster&language=zu')
      await user.click(link)
      expect(await within(details()).findByRole('heading', { level: 2, name: 'Zulu (zu)' })).toHaveFocus()
      expect(within(details()).getByText('No “zu” versions for this game.')).toBeInTheDocument()
      const check = await within(details()).findByRole('region', { name: 'Library check' })
      await within(check).findByRole('table')
      expect(rowsOf(check).map((row) => within(row).getAllByRole('cell').slice(0, 7).map((c) => c.textContent))).toEqual([
        ['Rule a', 'Words', '2', '0', '0', '2', 'Blocking'],
        ['Rule b', 'Words', '0', '0', '0', '0', 'Complete'],
      ])
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    },
  )

  it("offers the check on a book too, against the game's and the book's lists", async () => {
    const user = userEvent.setup()
    const mock = await withLists()
    render('/activity-library?engine=word-garden&book=the-fox', 'admin', mock)
    await screen.findByRole('complementary', { name: 'Details' })
    await within(details()).findByRole('heading', { level: 2, name: 'The Fox' })
    await user.selectOptions(await within(part('Check a language')).findByRole('combobox', { name: 'Language to check' }), 'hi')
    const link = within(part('Check a language')).getByRole('link', { name: 'Check Hindi (hi)' })
    expect(link).toHaveAttribute('href', '/activity-library?engine=word-garden&book=the-fox&language=hi')
    await user.click(link)
    expect(await within(details()).findByRole('heading', { level: 2, name: 'Hindi (hi)' })).toHaveFocus()
    expect(within(details()).getByText('No “hi” versions for this book.')).toBeInTheDocument()
    const result = await within(details()).findByRole('region', { name: 'Library check' })
    expect(await within(result).findAllByRole('row')).toHaveLength(4)
  })

  it('moves focus to a tier’s heading when "Check <language>" opens a language that has versions, and replaces the history entry like a tree pick', async () => {
    const user = userEvent.setup()
    const { router } = render('/activity-library?engine=feed-the-monster', 'user')
    await screen.findByRole('complementary', { name: 'Details' })
    await within(details()).findByRole('heading', { level: 2, name: 'Feed The Monster' })
    await user.selectOptions(await within(part('Check a language')).findByRole('combobox', { name: 'Language to check' }), 'en')
    await user.click(within(part('Check a language')).getByRole('link', { name: 'Check English (en)' }))
    expect(await within(details()).findByRole('heading', { level: 2, name: 'English (en)' })).toHaveFocus()
    expect(router.state.historyAction).toBe('REPLACE')
  })

  it('names a language with no versions by its code when the languages list doesn’t have it', async () => {
    render('/activity-library?engine=feed-the-monster&language=xx')
    await screen.findByRole('complementary', { name: 'Details' })
    expect(await within(details()).findByRole('heading', { level: 2, name: 'xx' })).toBeInTheDocument()
  })

  it('shows why the language list failed to load, as an alert, and loads it on "Try again"', async () => {
    const user = userEvent.setup()
    const mock = createMockApi({ signedInAs: 'user' })
    const list = mock.api.languages.list.bind(mock.api.languages)
    let down = true
    jest.spyOn(mock.api.languages, 'list').mockImplementation((query) => (down ? Promise.reject(new ApiError('Database unavailable', 500)) : list(query)))
    render('/activity-library?engine=feed-the-monster', 'user', mock)
    await screen.findByRole('complementary', { name: 'Details' })
    const picker = await within(details()).findByRole('region', { name: 'Check a language' })
    expect(await within(picker).findByRole('alert')).toHaveTextContent("Couldn't load the languages: Database unavailable")
    down = false
    await user.click(within(picker).getByRole('button', { name: 'Try again: load the languages' }))
    expect(await within(picker).findByRole('combobox', { name: 'Language to check' })).toBeInTheDocument()
  })

  it('says there is no check for a language the API doesn’t know', async () => {
    render('/activity-library?engine=feed-the-monster&language=xx')
    await screen.findByRole('complementary', { name: 'Details' })
    expect(await within(details()).findByText('No “xx” versions for this game.')).toBeInTheDocument()
    expect(
      await within(part('Library check')).findByText('No check: “xx” isn’t in the languages list, or the game or book isn’t known.'),
    ).toBeInTheDocument()
  })

  it('shows why the check failed, and checks again on "Try again"', async () => {
    const user = userEvent.setup()
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.requirements, 'check').mockRejectedValueOnce(new ApiError('Database unavailable', 500))
    render('/activity-library?engine=feed-the-monster&language=zu', 'user', mock)
    await screen.findByRole('complementary', { name: 'Details' })
    const check = await within(details()).findByRole('region', { name: 'Library check' })
    expect(await within(check).findByRole('alert')).toHaveTextContent("Couldn't check the language: Database unavailable")
    await user.click(within(check).getByRole('button', { name: 'Try again: check the language' }))
    expect(await within(check).findByText('The game has no requirements list in use, so nothing is checked.')).toBeInTheDocument()
  })

  it('has no accessibility violations with the picker and with a language’s check shown', async () => {
    const user = userEvent.setup()
    const { container } = render('/activity-library?engine=feed-the-monster', 'user', await withGameList('user'))
    await screen.findByRole('complementary', { name: 'Details' })
    await within(details()).findByRole('heading', { level: 2, name: 'Feed The Monster' })
    await user.selectOptions(await within(part('Check a language')).findByRole('combobox', { name: 'Language to check' }), 'zu')
    expect(await axe(container)).toHaveNoViolations()
    await user.click(within(part('Check a language')).getByRole('link', { name: 'Check Zulu (zu)' }))
    await within(await within(details()).findByRole('region', { name: 'Library check' })).findByRole('table')
    expect(await axe(container)).toHaveNoViolations()
  })
})
