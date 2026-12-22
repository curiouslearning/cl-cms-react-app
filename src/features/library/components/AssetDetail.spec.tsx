import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import type { ReactNode } from 'react'

import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderRoute } from '@/test/render'

import type { AudioPlayback } from './useAudioPlayback'
import { AssetDetail } from './AssetDetail'

const playback = (over: Partial<AudioPlayback> = {}): AudioPlayback => ({ state: 'idle', activeId: null, play: jest.fn(), stop: jest.fn(), ...over })
const mp3 = () => new File(['a'], 'a.mp3', { type: 'audio/mpeg' })

function open(assetId: string | null, mock = createMockApi({ signedInAs: 'user' }), extra: { pb?: AudioPlayback; onClear?: () => void; children?: ReactNode } = {}) {
  return renderRoute(
    <aside aria-label="Asset detail">
      <AssetDetail assetId={assetId} playback={extra.pb ?? playback()} onClear={extra.onClear ?? jest.fn()}>
        {extra.children}
      </AssetDetail>
    </aside>,
    { api: mock.api, controls: mock.controls, requireSession: false },
  )
}
const panel = () => within(screen.getByRole('complementary', { name: 'Asset detail' }))
const section = (name: string) => within(screen.getByRole('region', { name }))

describe('AssetDetail (spec 016, US3)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('asks to select an item when nothing is selected', () => {
    open(null)
    expect(panel().getByText('Select an item to see its details.')).toBeInTheDocument()
  })

  it('keeps its hidden status line 1 px wide, so it never widens the page (Git Issue 150, US1)', () => {
    open(null)
    const status = getComputedStyle(panel().getByRole('status'))
    expect([status.position, status.width, status.height]).toEqual(['absolute', '1px', '1px'])
  })

  it('shows a word: type · key (key in mono), the text large, “gloss” · /pronunciation/, tags, audio and used by (scenario 1)', async () => {
    open(seedIds.word('cat'))
    expect(await panel().findByRole('heading', { level: 3, name: 'cat' })).toBeInTheDocument()
    expect(panel().getByText('en.word.cat')).toBeInTheDocument()
    expect(panel().getByText(/^Word ·/)).toBeInTheDocument()
    expect(panel().getByText('“a small furry pet”')).toBeInTheDocument()
    expect(panel().getByText('/k æ t/')).toHaveAttribute('dir', 'ltr')
    expect(within(panel().getByRole('list', { name: 'Tags' })).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['animal', 'pets'])
    expect(section('Audio').getByText('No audio yet')).toBeInTheDocument()
    expect(section('Used by').getByText('Not used yet')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Segments' })).getAllByRole('listitem').map((l) => l.textContent)).toEqual([
      expect.stringContaining('c · /k/ [k]'),
      expect.stringContaining('a · /a/ [æ]'),
      expect.stringContaining('t · /t/ [t]'),
    ])
  })

  it('shows an Arabic word in a bdi with automatic direction and its language, and its IPA left to right (T024)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const created = await mock.api.words.create({ languageCode: 'en', text: 'كتاب', segments: [], gloss: 'book', tags: ['كتب'] })
    const { container } = open(created.id, mock)
    const heading = await panel().findByRole('heading', { level: 3, name: 'كتاب' })
    const text = within(heading).getByText('كتاب')
    expect(text.tagName).toBe('BDI')
    expect(text).toHaveAttribute('dir', 'auto')
    expect(text).toHaveAttribute('lang', 'en')
    expect(within(panel().getByRole('list', { name: 'Tags' })).getByText('كتب')).toHaveAttribute('dir', 'auto')
    expect(await axe(container)).toHaveNoViolations()
  })

  describe('the player (scenario 3)', () => {
    const withAudio = async () => {
      const mock = createMockApi({ signedInAs: 'user' })
      await mock.api.words.uploadAudio(seedIds.word('cat'), mp3())
      return mock
    }

    it('has a play button named "Play audio of cat" that asks the shared playback to play, and shows the length once the metadata loads', async () => {
      const pb = playback()
      open(seedIds.word('cat'), await withAudio(), { pb })
      const button = await panel().findByRole('button', { name: 'Play audio of cat' })
      const audio = document.querySelector('audio')
      expect(audio).toHaveAttribute('preload', 'metadata')
      expect(audio?.src).toMatch(/^data:audio\/mpeg/)
      expect(audio).not.toHaveAttribute('controls')
      Object.defineProperty(audio, 'duration', { value: 0.84, configurable: true })
      audio?.dispatchEvent(new Event('loadedmetadata'))
      expect(await panel().findByText('0.8 s')).toBeInTheDocument()
      await userEvent.click(button)
      expect(pb.play).toHaveBeenCalledWith(seedIds.word('cat'), expect.stringMatching(/^data:audio/))
    })

    it('shows Pause while its item plays, and Pause stops the shared playback', async () => {
      const pb = playback({ state: 'playing', activeId: seedIds.word('cat') })
      open(seedIds.word('cat'), await withAudio(), { pb })
      await userEvent.click(await panel().findByRole('button', { name: 'Pause audio of cat' }))
      expect(pb.stop).toHaveBeenCalled()
    })

    it('stays on Play when another item plays', async () => {
      open(seedIds.word('cat'), await withAudio(), { pb: playback({ state: 'playing', activeId: 'other' }) })
      expect(await panel().findByRole('button', { name: 'Play audio of cat' })).toBeInTheDocument()
    })

    it('reports audio that cannot be played in an always-mounted status', async () => {
      const mock = await withAudio()
      open(seedIds.word('cat'), mock, { pb: playback({ state: 'error', activeId: seedIds.word('cat') }) })
      await panel().findByRole('button', { name: 'Play audio of cat' })
      expect(within(screen.getByRole('region', { name: 'Audio' })).getByRole('status')).toHaveTextContent('Couldn’t play the audio')
    })

    it('keeps the status in the page, empty, while nothing failed', async () => {
      open(seedIds.word('cat'), await withAudio(), { pb: playback() })
      await panel().findByRole('button', { name: 'Play audio of cat' })
      expect(within(screen.getByRole('region', { name: 'Audio' })).getByRole('status')).toBeEmptyDOMElement()
    })
  })

  it('shows a grapheme with its sounds, how many have audio, and each sound playable (scenario 4)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const c = (await mock.api.graphemes.list('en')).find((g) => g.text === 'c')
    await mock.api.graphemes.uploadSoundAudio(c?.id ?? '', c?.sounds[0]?.id ?? '', mp3())
    const pb = playback()
    open(seedIds.grapheme('c'), mock, { pb })
    expect(await panel().findByRole('heading', { level: 3, name: 'c' })).toBeInTheDocument()
    expect(panel().getByText('en.grapheme.c')).toBeInTheDocument()
    expect(section('Sounds').getByText('1 of 1 sounds have audio')).toBeInTheDocument()
    expect(section('Sounds').getByText((_, el) => el?.tagName === 'SPAN' && el.textContent?.startsWith('/k/ [k]') === true)).toBeInTheDocument()
    expect(section('Sounds').getByText('Audio linked')).toBeInTheDocument()
    await userEvent.click(section('Sounds').getByRole('button', { name: 'Play c /k/' }))
    expect(pb.play).toHaveBeenCalledWith(seedIds.sound('c'), expect.stringMatching(/^data:audio/))
  })

  it('shows a phoneme with the sounds that use it (grapheme text and audio state)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const k = (await mock.api.library.assets({ language: 'en', type: 'phoneme', q: '/k/' })).items[0]
    open(k?.id ?? '', mock)
    expect(await panel().findByRole('heading', { level: 3, name: '/k/' })).toBeInTheDocument()
    expect(panel().getAllByText('/k/')).toHaveLength(2)
    expect(panel().getByText('Phoneme ·')).toBeInTheDocument()
    const list = section('Sounds that use it')
    expect(list.getAllByRole('listitem').map((l) => l.textContent)).toEqual([expect.stringContaining('c'), expect.stringContaining('k')])
    expect(list.getAllByText('Audio missing')).toHaveLength(2)
  })

  it('shows a syllable and a sentence (their gloss), with an audio section', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const [syllable] = await mock.api.syllables.list('en')
    const view = open(syllable?.id ?? '', mock)
    expect(await panel().findByRole('heading', { level: 3, name: 'ca' })).toBeInTheDocument()
    expect(panel().getByText('en.syllable.ca')).toBeInTheDocument()
    expect(section('Audio').getByText('No audio yet')).toBeInTheDocument()
    view.unmount()
    const [sentence] = await mock.api.sentences.list('en')
    open(sentence?.id ?? '', mock)
    expect(await panel().findByRole('heading', { level: 3, name: 'The cat sat.' })).toBeInTheDocument()
    expect(panel().getByText('“A short sentence about a cat.”')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Sounds' })).not.toBeInTheDocument()
  })

  it('lists where it is used: each app, its contents with language and a link, and its references (scenario 5)', async () => {
    open(seedIds.grapheme('c'))
    const used = await screen.findByRole('region', { name: 'Used by' })
    expect(within(used).getByText('FTM references preview')).toBeInTheDocument()
    const link = within(used).getByRole('link', { name: 'English – outdated letters (en)' })
    expect(link).toHaveAttribute('href', expect.stringMatching(new RegExp(`^/apps/${PREVIEW_SEED_IDS.app}/contents/`)))
    expect(within(used).getAllByText('Not active').length).toBeGreaterThan(0)
    expect(within(used).getAllByText(/^\/Levels\//).length).toBeGreaterThan(0)
  })

  it('says "This item no longer exists" with a button that clears the selection (scenario 6)', async () => {
    const onClear = jest.fn()
    open('gone', undefined, { onClear })
    expect(await panel().findByText('This item no longer exists')).toBeInTheDocument()
    await userEvent.click(panel().getByRole('button', { name: 'Clear selection' }))
    expect(onClear).toHaveBeenCalled()
  })

  it('shows another failure with Try again', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.library, 'asset').mockRejectedValueOnce(new Error('boom'))
    open(seedIds.word('cat'), mock)
    expect(await panel().findByText("Couldn't load the item: boom")).toBeInTheDocument()
    await userEvent.click(panel().getByRole('button', { name: 'Try again' }))
    expect(await panel().findByRole('heading', { level: 3, name: 'cat' })).toBeInTheDocument()
  })

  it('has no edit controls for a contributor (and none yet for anyone: the actions arrive with T015)', async () => {
    open(seedIds.word('cat'), createMockApi({ signedInAs: 'contributor' }))
    await panel().findByRole('heading', { level: 3, name: 'cat' })
    expect(panel().queryByRole('button', { name: /Edit|Delete|Upload|Replace|Remove/ })).not.toBeInTheDocument()
  })

  it('takes another section without the others changing: an extra child joins the column', async () => {
    open(seedIds.word('cat'), undefined, { children: <section aria-label="Review history">future section</section> })
    await panel().findByRole('heading', { level: 3, name: 'cat' })
    expect(screen.getByRole('region', { name: 'Review history' })).toBeInTheDocument()
    for (const name of ['Audio', 'Segments', 'Used by']) expect(screen.getByRole('region', { name })).toBeInTheDocument()
  })

  it.each([
    ['grapheme', () => seedIds.grapheme('c')],
    ['word', () => seedIds.word('cat')],
  ])('has no accessibility violations for a %s', async (_, id) => {
    const { container } = open(id())
    await panel().findAllByRole('heading', { level: 3 })
    await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument())
    expect(await axe(container)).toHaveNoViolations()
  })

  it.each(['phoneme', 'syllable', 'sentence'] as const)('has no accessibility violations for a %s', async (type) => {
    const mock = createMockApi({ signedInAs: 'user' })
    const row = (await mock.api.library.assets({ language: 'en', type })).items[0]
    const { container } = open(row?.id ?? '', mock)
    await panel().findAllByRole('heading', { level: 3 })
    expect(await axe(container)).toHaveNoViolations()
  })
})
