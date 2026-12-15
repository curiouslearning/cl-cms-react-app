import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { useState } from 'react'

import type { Grapheme } from '@/shared/api'

import { soundOptions, type SegmentOption } from '../model/segments'
import { SegmentBuilder } from './SegmentBuilder'

const grapheme = (text: string, ...labels: string[]): Grapheme => ({
  id: `g-${text}`,
  languageCode: 'en',
  text,
  notes: '',
  hasImage: false,
  sounds: labels.map((label, i) => ({ id: `s-${text}-${label}`, graphemeId: `g-${text}`, phoneme: { id: `p-${label}`, label, ipa: null }, hasAudio: false, sortOrder: i, publicAudioUrl: null })),
  createdAt: '',
  updatedAt: '',
})
const GRAPHEMES = [grapheme('c', '/k/', '/s/'), grapheme('a', 'a'), grapheme('t', 't'), grapheme('h', 'h'), grapheme('ch', '/tʃ/'), grapheme('x')]

function Harness({
  initialText = '',
  initial = [],
  editable = true,
  graphemes = GRAPHEMES,
}: {
  readonly initialText?: string
  readonly initial?: readonly SegmentOption[]
  readonly editable?: boolean
  readonly graphemes?: readonly Grapheme[]
}) {
  const [text, setText] = useState(initialText)
  const [segments, setSegments] = useState(initial)
  return (
    <>
      <label>
        Word
        <input value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <SegmentBuilder text={text} segments={segments} options={soundOptions(graphemes)} graphemes={graphemes} editable={editable} onChange={setSegments} />
    </>
  )
}

const chips = () => within(screen.getByRole('list', { name: 'Segments' })).getAllByRole('listitem').map((li) => li.getAttribute('aria-label'))
const opt = (graphemeText: string, phonemeLabel: string): SegmentOption => ({ soundId: `s-${graphemeText}-${phonemeLabel}`, graphemeText, phonemeLabel })
const CAT = [opt('c', '/k/'), opt('a', 'a'), opt('t', 't')]

describe('SegmentBuilder (spec 007, US4)', () => {
  it('adds sounds as chips showing grapheme and phoneme, telling two sounds of one grapheme apart', async () => {
    render(<Harness />)
    expect(screen.getByText('No segments yet.')).toBeInTheDocument()
    const select = screen.getByLabelText('Sound to add')
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['a (a)', 'c (/k/)', 'c (/s/)', 'ch (/tʃ/)', 'h (h)', 't (t)'])
    await userEvent.selectOptions(select, 'c (/k/)')
    await userEvent.click(screen.getByRole('button', { name: 'Add segment' }))
    await userEvent.selectOptions(select, 'c (/s/)')
    await userEvent.click(screen.getByRole('button', { name: 'Add segment' }))
    expect(chips()).toEqual(['segment 1, c (/k/)', 'segment 2, c (/s/)'])
    expect(screen.getByRole('status')).toHaveTextContent('Added c (/s/).')
  })

  it('moves a segment earlier and later with the keyboard, keeping focus on the moved chip', async () => {
    const user = userEvent.setup()
    render(<Harness initialText="cat" initial={[opt('t', 't'), ...CAT.slice(0, 2)]} />)
    screen.getByRole('button', { name: 'Move segment 1, t (t) later' }).focus()
    await user.keyboard('{Enter}')
    expect(chips()).toEqual(['segment 1, c (/k/)', 'segment 2, t (t)', 'segment 3, a (a)'])
    expect(screen.getByRole('button', { name: 'Move segment 2, t (t) later' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(chips()).toEqual(['segment 1, c (/k/)', 'segment 2, a (a)', 'segment 3, t (t)'])
    expect(screen.getByRole('button', { name: 'Move segment 3, t (t) later' })).toHaveFocus()
    // Already last: nothing moves and focus stays.
    expect(screen.getByRole('button', { name: 'Move segment 3, t (t) later' })).toHaveAttribute('aria-disabled', 'true')
    await user.keyboard('{Enter}')
    expect(chips()).toEqual(['segment 1, c (/k/)', 'segment 2, a (a)', 'segment 3, t (t)'])
    expect(screen.getByRole('button', { name: 'Move segment 3, t (t) later' })).toHaveFocus()
    screen.getByRole('button', { name: 'Move segment 2, a (a) earlier' }).focus()
    await user.keyboard(' ')
    expect(chips()).toEqual(['segment 1, a (a)', 'segment 2, c (/k/)', 'segment 3, t (t)'])
    expect(screen.getByRole('button', { name: 'Move segment 1, a (a) earlier' })).toHaveFocus()
  })

  it('removes a segment, moving focus to the next one, then to the sound picker when none are left', async () => {
    const user = userEvent.setup()
    render(<Harness initialText="ca" initial={CAT.slice(0, 2)} />)
    screen.getByRole('button', { name: 'Remove segment 1, c (/k/)' }).focus()
    await user.keyboard('{Enter}')
    expect(chips()).toEqual(['segment 1, a (a)'])
    expect(screen.getByRole('button', { name: 'Remove segment 1, a (a)' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByText('No segments yet.')).toBeInTheDocument()
    expect(screen.getByLabelText('Sound to add')).toHaveFocus()
  })

  it('moves focus to "Auto-fill from text" after removing the last chip when the language has no sounds (T024)', async () => {
    const user = userEvent.setup()
    render(<Harness initialText="c" initial={[opt('c', '/k/')]} graphemes={[grapheme('x')]} />)
    screen.getByRole('button', { name: 'Remove segment 1, c (/k/)' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByText('No segments yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Auto-fill from text' })).toHaveFocus()
  })

  it('auto-fills from the text by greedy longest match, with each grapheme’s first sound', async () => {
    render(<Harness initialText="Chat" initial={[opt('t', 't')]} />)
    await userEvent.click(screen.getByRole('button', { name: 'Auto-fill from text' }))
    expect(chips()).toEqual(['segment 1, ch (/tʃ/)', 'segment 2, a (a)', 'segment 3, t (t)'])
    expect(screen.getByRole('status')).toHaveTextContent('Auto-filled 3 segments.')
  })

  it('names the characters auto-fill could not match', async () => {
    render(<Harness initialText="taxi" />)
    await userEvent.click(screen.getByRole('button', { name: 'Auto-fill from text' }))
    expect(chips()).toEqual(['segment 1, t (t)', 'segment 2, a (a)'])
    expect(screen.getByRole('status')).toHaveTextContent('Auto-filled 2 segments. No grapheme with a sound matches "x", "i".')
  })

  it('keeps the existing segments when auto-fill matches nothing (T021)', async () => {
    render(<Harness initialText="xyz" initial={CAT} />)
    await userEvent.click(screen.getByRole('button', { name: 'Auto-fill from text' }))
    expect(chips()).toEqual(['segment 1, c (/k/)', 'segment 2, a (a)', 'segment 3, t (t)'])
    expect(screen.getByRole('status')).toHaveTextContent('No grapheme with a sound matches "x", "y", "z". The segments are unchanged.')
  })

  it('asks for the text before auto-filling', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: 'Auto-fill from text' }))
    expect(screen.getByRole('status')).toHaveTextContent('Type the word first, then auto-fill its segments.')
  })

  it('notes, without blocking, when the segments don’t spell the word', async () => {
    render(<Harness initialText="cat" initial={CAT} />)
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
    expect(screen.getByText('Preview: c·a·t')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Word'), 's')
    expect(screen.getByRole('note')).toHaveTextContent('The segments spell "cat", not "cats". You can still save.')
  })

  it('shows the segments without controls when read-only', () => {
    render(<Harness initialText="cat" initial={CAT} editable={false} />)
    expect(chips()).toEqual(['segment 1, c (/k/)', 'segment 2, a (a)', 'segment 3, t (t)'])
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Sound to add')).not.toBeInTheDocument()
  })

  it('says when the language’s letters have no sounds, pointing at the Library (spec 077, US4)', () => {
    render(<Harness graphemes={[grapheme('x')]} />)
    expect(screen.getByText('This language\'s letters have no sounds yet. Add sounds to its letters in the Library first.')).toBeInTheDocument()
  })

  it('has no axe violations', async () => {
    const { container } = render(<Harness initialText="cats" initial={CAT} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
