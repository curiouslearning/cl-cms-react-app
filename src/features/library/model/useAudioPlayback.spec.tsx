import { act, renderHook } from '@testing-library/react'

import { useAudioPlayback } from './useAudioPlayback'

class FakeAudio {
  static instances: FakeAudio[] = []
  static failPlay = false
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  paused = false
  readonly src: string
  constructor(src: string) {
    this.src = src
    FakeAudio.instances.push(this)
  }
  play() {
    return FakeAudio.failPlay ? Promise.reject(new Error('NotSupportedError')) : Promise.resolve()
  }
  pause() {
    this.paused = true
  }
}

const original = window.Audio
beforeEach(() => {
  FakeAudio.instances = []
  FakeAudio.failPlay = false
  window.Audio = FakeAudio as unknown as typeof Audio
})
afterEach(() => {
  window.Audio = original
})

describe('useAudioPlayback (spec 016, FR-012)', () => {
  it('starts idle, plays an item and stops it', () => {
    const { result } = renderHook(() => useAudioPlayback())
    expect(result.current).toMatchObject({ state: 'idle', activeId: null })
    act(() => result.current.play('a', 'u/a'))
    expect(result.current).toMatchObject({ state: 'playing', activeId: 'a' })
    expect(FakeAudio.instances.map((i) => i.src)).toEqual(['u/a'])
    act(() => result.current.stop())
    expect(result.current).toMatchObject({ state: 'idle', activeId: null })
    expect(FakeAudio.instances[0]?.paused).toBe(true)
  })

  it('stops the first item when another starts: only one audio plays at a time', () => {
    const { result } = renderHook(() => useAudioPlayback())
    act(() => result.current.play('a', 'u/a'))
    act(() => result.current.play('b', 'u/b'))
    expect(FakeAudio.instances.map((i) => i.paused)).toEqual([true, false])
    expect(result.current.activeId).toBe('b')
  })

  it('returns to idle when the file ends', () => {
    const { result } = renderHook(() => useAudioPlayback())
    act(() => result.current.play('a', 'u/a'))
    act(() => FakeAudio.instances[0]?.onended?.())
    expect(result.current).toMatchObject({ state: 'idle', activeId: null })
  })

  it('reports an error for the item when play() is refused or the file fails to load', async () => {
    const { result } = renderHook(() => useAudioPlayback())
    FakeAudio.failPlay = true
    await act(async () => {
      result.current.play('a', 'u/a')
    })
    expect(result.current).toMatchObject({ state: 'error', activeId: 'a' })
    FakeAudio.failPlay = false
    act(() => result.current.play('b', 'u/b'))
    act(() => FakeAudio.instances[1]?.onerror?.())
    expect(result.current).toMatchObject({ state: 'error', activeId: 'b' })
  })

  it('ignores the end of an audio that was replaced, and pauses on unmount', () => {
    const { result, unmount } = renderHook(() => useAudioPlayback())
    act(() => result.current.play('a', 'u/a'))
    act(() => result.current.play('b', 'u/b'))
    act(() => FakeAudio.instances[0]?.onended?.())
    expect(result.current.activeId).toBe('b')
    unmount()
    expect(FakeAudio.instances[1]?.paused).toBe(true)
  })
})
