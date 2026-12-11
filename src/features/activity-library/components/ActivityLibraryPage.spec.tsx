import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Role } from '@/shared/api'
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
