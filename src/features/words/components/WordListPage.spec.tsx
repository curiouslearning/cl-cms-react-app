import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { renderSection } from '@/test/renderSection'

import { WordListPage } from './WordListPage'

const routes = [{ path: '/words', element: <WordListPage /> }]
const render = (role: Role = 'user', mock = createMockApi({ signedInAs: role })) => renderSection(routes, { url: '/words', role, mock })
const table = () => screen.findByRole('table')
const row = (text: string) => {
  const tr = screen.getByRole('link', { name: text }).closest('tr')
  if (!tr) throw new Error(`no row for ${text}`)
  return within(tr)
}

describe('WordListPage (spec 007, US4)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('lists the chosen language’s words by text, with a segment preview and audio state', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.words.uploadAudio(seedIds.word('dog'), new File(['o'], 'dog.ogg', { type: 'audio/ogg' }))
    render('user', mock)
    const list = within(await table())
    expect(list.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Word', 'Segments', 'Audio'])
    expect(screen.getByRole('heading', { level: 2, name: 'Words of English' })).toBeInTheDocument()
    expect(list.getAllByRole('link').map((l) => l.textContent)).toEqual(['cat', 'dog', 'map'])
    expect(row('cat').getAllByRole('cell').map((c) => c.textContent)).toEqual(['cat', 'c·a·t', 'no'])
    expect(row('dog').getAllByRole('cell').map((c) => c.textContent)).toEqual(['dog', 'd·o·g', 'yes'])
  })

  it('shows a word without segments', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.words.create({ languageCode: 'en', text: 'hmm', segments: [] })
    render('user', mock)
    await table()
    expect(row('hmm').getAllByRole('cell').map((c) => c.textContent)).toEqual(['hmm', 'none', 'no'])
  })

  it('follows the language picker', async () => {
    render()
    await table()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'sw')
    expect(await screen.findByText('No words in Swahili yet — add one with "New word".')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('link', { name: 'cat' })).not.toBeInTheDocument())
  })

  it('opens a word from its row, and offers "New word" to editors', async () => {
    const { router } = render('admin')
    await table()
    expect(screen.getByRole('link', { name: 'New word' })).toHaveAttribute('href', '/words/new')
    expect(screen.getByRole('link', { name: 'map' })).toHaveAttribute('href', `/words/${seedIds.word('map')}`)
    await userEvent.click(row('map').getAllByRole('cell')[1] ?? document.body)
    expect(router.state.location.pathname).toBe(`/words/${seedIds.word('map')}`)
  })

  it('is read-only for contributors', async () => {
    render('contributor')
    await table()
    expect(screen.getByText('Contributors have read-only access to words.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'New word' })).not.toBeInTheDocument()
  })

  it('shows a load failure in place of the table', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.words, 'list').mockRejectedValue(new Error('Database unavailable'))
    render('user', mock)
    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable')
  })

  it('has no axe violations', async () => {
    const { container } = render()
    await table()
    expect(await axe(container)).toHaveNoViolations()
  })
})
