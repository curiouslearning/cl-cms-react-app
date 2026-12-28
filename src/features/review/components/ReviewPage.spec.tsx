import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { ReviewAsset, ReviewerRole } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderRoute } from '@/test/render'

import { ReviewPage } from './ReviewPage'

/** A mock with a reviewer an admin has added, signed in. */
async function reviewerMock(role: ReviewerRole, reviewLanguages: readonly string[]) {
  const mock = createMockApi({ signedInAs: 'admin' })
  await mock.api.users.add({ email: 'juma@partner.org', note: '', role, reviewLanguages })
  mock.controls.signInAs(role)
  return mock
}
const show = (mock: Awaited<ReturnType<typeof reviewerMock>>) => renderRoute(<ReviewPage />, { ...mock, path: '/review', requireSession: true })
const table = (name: string) => screen.findByRole('region', { name }).then((el) => within(el))
const word = (n: number): ReviewAsset => ({ type: 'word', id: `w${String(n)}`, text: `neno${String(n)}`, imageUrl: null, recordings: [{ label: null, audioUrl: null }] })

describe('ReviewPage, asset reviewer (Git Issue 61, US2)', () => {
  it('opens on the letters of the first language: text, picture and a player for each recording, or that there is none', async () => {
    const mock = await reviewerMock('asset-reviewer', ['sw'])
    const letter: ReviewAsset = {
      type: 'grapheme',
      id: 'g1',
      text: 'ch',
      imageUrl: 'https://cms.example.org/ch.png',
      recordings: [{ label: '/tʃ/', audioUrl: 'https://cms.example.org/ch.mp3' }, { label: '/k/', audioUrl: null }],
    }
    jest.spyOn(mock.api.review, 'assets').mockResolvedValue({ items: [letter], total: 1, limit: 50, offset: 0 })
    show(mock)
    const letters = await table('Letters in Swahili')
    expect(letters.getByRole('rowheader', { name: 'ch' })).toBeInTheDocument()
    expect(letters.getByText('ch')).toHaveAttribute('lang', 'sw')
    expect(letters.getByRole('img', { name: 'Picture for ch' })).toHaveAttribute('src', letter.imageUrl)
    expect(letters.getByLabelText('Recording of ch, /tʃ/')).toHaveAttribute('src', 'https://cms.example.org/ch.mp3')
    expect(letters.getByText('No recording')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Pages' })).not.toBeInTheDocument()
  })

  it('numbers the players of a letter that has one label twice', async () => {
    const mock = await reviewerMock('asset-reviewer', ['sw'])
    const recording = (label: string, file: string) => ({ label, audioUrl: `https://cms.example.org/${file}.mp3` })
    const letter: ReviewAsset = { type: 'grapheme', id: 'g1', text: 'c', imageUrl: null, recordings: [recording('/k/', 'one'), recording('/s/', 'two'), recording('/k/', 'three')] }
    jest.spyOn(mock.api.review, 'assets').mockResolvedValue({ items: [letter], total: 1, limit: 50, offset: 0 })
    show(mock)
    const letters = await table('Letters in Swahili')
    expect(letters.getByLabelText('Recording of c, /k/ (1)')).toHaveAttribute('src', 'https://cms.example.org/one.mp3')
    expect(letters.getByLabelText('Recording of c, /s/')).toBeInTheDocument()
    expect(letters.getByLabelText('Recording of c, /k/ (2)')).toHaveAttribute('src', 'https://cms.example.org/three.mp3')
  })

  it('shows another kind, and keeps it for another of their languages', async () => {
    show(await reviewerMock('asset-reviewer', ['en', 'sw']))
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Kind of asset' }), 'Words')
    const first = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Language' })
    expect([...first.options].map((o) => o.value).sort()).toEqual(['en', 'sw'])
    await userEvent.selectOptions(first, 'en')
    expect((await table('Words in English')).getByText('cat')).toBeInTheDocument()
  })

  it('pages through a long list, and the page buttons keep focus', async () => {
    const mock = await reviewerMock('asset-reviewer', ['sw'])
    const assets = jest.spyOn(mock.api.review, 'assets').mockImplementation(({ offset, limit }) =>
      Promise.resolve({ items: [word(offset + 1)], total: 60, limit, offset }),
    )
    show(mock)
    await screen.findByText('neno1')
    const range = screen.getByText('1 to 50 of 60').closest('[aria-live="polite"]')
    expect(range).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(assets).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await screen.findByText('neno51')
    // The same region, so the change is announced.
    expect(range).toHaveTextContent('51 to 60 of 60')
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(assets).toHaveBeenCalledTimes(2)
  })

  it.each([
    [40, 'neno1', 0],
    [100, 'neno51', 50],
  ])('goes back to the last page when the list has shrunk to %d', async (left, text, lastOffset) => {
    const mock = await reviewerMock('asset-reviewer', ['sw'])
    let total = 140
    const assets = jest.spyOn(mock.api.review, 'assets').mockImplementation(({ offset, limit }) =>
      Promise.resolve({ items: offset < total ? [word(offset + 1)] : [], total, limit, offset }),
    )
    show(mock)
    await screen.findByText('neno1')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await screen.findByText('neno51')
    total = left
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(assets).toHaveBeenLastCalledWith(expect.objectContaining({ offset: lastOffset }))
  })

  it('says when the language has none of a kind', async () => {
    const mock = await reviewerMock('asset-reviewer', ['sw'])
    jest.spyOn(mock.api.review, 'assets').mockResolvedValue({ items: [], total: 0, limit: 50, offset: 0 })
    show(mock)
    expect(await screen.findByText('Swahili has no letters yet.')).toBeInTheDocument()
  })

  it('offers no control that changes anything, and has no axe violation', async () => {
    const { container } = show(await reviewerMock('asset-reviewer', ['en']))
    await table('Letters in English')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('ReviewPage, game reviewer (Git Issue 61, US2)', () => {
  it('lists the published games of the language with their versions', async () => {
    const mock = await reviewerMock('game-reviewer', ['sw'])
    jest.spyOn(mock.api.review, 'games').mockResolvedValue([{ appKey: 'wg:the-fox', title: 'The Fox', packs: [{ kind: 'engine', version: 3 }, { kind: 'core', version: 2 }, { kind: 'lang', version: 1 }] }])
    const { container } = show(mock)
    const row = (await table('Games in Swahili')).getByRole('row', { name: /The Fox/ })
    expect(within(row).getByRole('rowheader', { name: 'The Fox' })).toBeInTheDocument()
    expect(row).toHaveTextContent('Engine v3 · Book v2 · Language v1')
    expect(screen.queryByRole('combobox', { name: 'Kind of asset' })).not.toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('says when no game is published', async () => {
    const mock = await reviewerMock('game-reviewer', ['sw'])
    jest.spyOn(mock.api.review, 'games').mockResolvedValue([])
    show(mock)
    expect(await screen.findByText('Swahili has no published game yet.')).toBeInTheDocument()
  })
})

describe.each(['asset-reviewer', 'game-reviewer'] as const)('ReviewPage, %s (Git Issue 61, US2)', (role) => {
  it('says when no language is assigned, and whom to ask', async () => {
    show(await reviewerMock(role, []))
    expect(await screen.findByText('No language is assigned to you yet. Ask your contact at Curious Learning to add one.')).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it.each([
    ['languages', "Couldn't load your languages: Internal Server Error", 'Try again: load your languages'],
    [role === 'asset-reviewer' ? 'assets' : 'games', `Couldn't load the ${role === 'asset-reviewer' ? 'letters' : 'games'}: Internal Server Error`, `Try again: load the ${role === 'asset-reviewer' ? 'letters' : 'games'}`],
  ] as const)('shows why the %s failed to load, and tries again', async (read, message, retry) => {
    const mock = await reviewerMock(role, ['en'])
    jest.spyOn(mock.api.review, read).mockRejectedValueOnce(new Error('Internal Server Error'))
    show(mock)
    expect(await screen.findByText(message)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: retry }))
    expect(await screen.findByRole('region', { name: /in English$/ })).toBeInTheDocument()
  })
})
