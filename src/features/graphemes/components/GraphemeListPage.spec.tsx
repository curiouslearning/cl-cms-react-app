import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { defaultSeed, seedIds } from '@/shared/api/mock/seed'
import { renderSection } from '@/test/renderSection'

import { GraphemeListPage } from './GraphemeListPage'

const routes = [{ path: '/graphemes', element: <GraphemeListPage /> }]
const render = (role: Role = 'user', mock = createMockApi({ signedInAs: role })) => renderSection(routes, { url: '/graphemes', role, mock })
const table = () => screen.findByRole('table')
const row = (text: string) => {
  const link = screen.getByRole('link', { name: text })
  const tr = link.closest('tr')
  if (!tr) throw new Error(`no row for ${text}`)
  return within(tr)
}

describe('GraphemeListPage (spec 007, US2)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('lists the chosen language’s graphemes by text, with their sounds, image and audio', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.graphemes.uploadImage(seedIds.grapheme('a'), new File(['p'], 'a.png', { type: 'image/png' }))
    await mock.api.graphemes.uploadSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'), new File(['a'], 'a.mp3', { type: 'audio/mpeg' }))
    const k = await mock.api.phonemes.create({ languageCode: 'en', label: '/θ/' })
    await mock.api.graphemes.addSound(seedIds.grapheme('c'), k.id)
    render('user', mock)
    const list = within(await table())
    expect(list.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Grapheme', 'Sounds', 'Image', 'Sounds with audio'])
    expect(screen.getByRole('heading', { level: 2, name: 'Graphemes of English' })).toBeInTheDocument()
    const texts = list.getAllByRole('link').map((l) => l.textContent)
    expect(texts).toHaveLength(26)
    expect(texts.slice(0, 3)).toEqual(['a', 'b', 'c'])
    expect(row('a').getAllByRole('cell').map((c) => c.textContent)).toEqual(['a', '/a/', 'yes', '1 of 1'])
    expect(row('c').getAllByRole('cell').map((c) => c.textContent)).toEqual(['c', '/k/, /θ/', 'no', '0 of 2'])
  })

  it('follows the language picker', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.graphemes.create({ languageCode: 'sw', text: 'ng' })
    render('user', mock)
    await table()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'sw')
    expect(await screen.findByRole('heading', { level: 2, name: 'Graphemes of Swahili' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByRole('link').map((l) => l.textContent)).toContain('ng'))
    expect(screen.queryByRole('link', { name: 'a' })).not.toBeInTheDocument()
  })

  it('says when the language has no graphemes yet', async () => {
    render()
    await table()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'zu')
    expect(await screen.findByText('No graphemes in Zulu yet — add one with "New grapheme".')).toBeInTheDocument()
  })

  it('opens a grapheme from its row, by pointer anywhere in the row or by its link', async () => {
    const { router } = render()
    await table()
    expect(screen.getByRole('link', { name: 'c' })).toHaveAttribute('href', `/graphemes/${seedIds.grapheme('c')}`)
    await userEvent.click(row('c').getAllByRole('cell')[2] ?? document.body)
    expect(router.state.location.pathname).toBe(`/graphemes/${seedIds.grapheme('c')}`)
  })

  it('offers "New grapheme" to editors', async () => {
    render('admin')
    await table()
    expect(screen.getByRole('link', { name: 'New grapheme' })).toHaveAttribute('href', '/graphemes/new')
  })

  it('is read-only for contributors', async () => {
    render('contributor')
    await table()
    expect(screen.getByText('Contributors have read-only access to graphemes.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'New grapheme' })).not.toBeInTheDocument()
  })

  it('shows a load failure in place of the table', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.graphemes, 'list').mockRejectedValue(new Error('Database unavailable'))
    render('user', mock)
    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable')
  })

  it('points to Languages when there are no languages', async () => {
    const seed = defaultSeed()
    seed.languages = []
    render('user', createMockApi({ signedInAs: 'user', seed }))
    expect(await screen.findByRole('heading', { name: 'No languages yet' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Languages' })).toHaveAttribute('href', '/languages')
  })

  it('has no axe violations', async () => {
    const { container } = render()
    await table()
    expect(await axe(container)).toHaveNoViolations()
  })
})
