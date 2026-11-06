import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { AudioPlayback } from '../model/useAudioPlayback'
import { PlayButton } from './PlayButton'

const playback = (over: Partial<AudioPlayback> = {}): AudioPlayback => ({ state: 'idle', activeId: null, play: jest.fn(), stop: jest.fn(), ...over })

describe('PlayButton (spec 016, FR-011)', () => {
  it('is named "Play <text>" and plays its url on click', async () => {
    const pb = playback()
    render(<PlayButton id="w1" text="kitabu" url="/a.mp3" playback={pb} />)
    await userEvent.click(screen.getByRole('button', { name: 'Play kitabu' }))
    expect(pb.play).toHaveBeenCalledWith('w1', '/a.mp3')
  })

  it('becomes "Pause <text>" while its item plays and stops on click', async () => {
    const pb = playback({ state: 'playing', activeId: 'w1' })
    render(<PlayButton id="w1" text="kitabu" url="/a.mp3" playback={pb} />)
    await userEvent.click(screen.getByRole('button', { name: 'Pause kitabu' }))
    expect(pb.stop).toHaveBeenCalled()
  })

  it('stays "Play" when another item plays or its own audio failed', () => {
    const { rerender } = render(<PlayButton id="w1" text="kitabu" url="/a.mp3" playback={playback({ state: 'playing', activeId: 'other' })} />)
    expect(screen.getByRole('button', { name: 'Play kitabu' })).toBeInTheDocument()
    rerender(<PlayButton id="w1" text="kitabu" url="/a.mp3" playback={playback({ state: 'error', activeId: 'w1' })} />)
    expect(screen.getByRole('button', { name: 'Play kitabu' })).toBeInTheDocument()
  })

  it('has no accessibility violations (playing and idle)', async () => {
    const { container, rerender } = render(<PlayButton id="w1" text="kitabu" url="/a.mp3" playback={playback()} />)
    expect(await axe(container)).toHaveNoViolations()
    rerender(<PlayButton id="w1" text="kitabu" url="/a.mp3" playback={playback({ state: 'playing', activeId: 'w1' })} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
