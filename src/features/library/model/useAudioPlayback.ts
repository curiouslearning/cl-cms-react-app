import { useCallback, useEffect, useRef, useState } from 'react'

export type PlaybackState = 'idle' | 'playing' | 'error'

export interface AudioPlayback {
  readonly state: PlaybackState
  /** The item that is playing, or the one whose audio failed; `null` when idle. */
  readonly activeId: string | null
  /** Starts `url` for the item `id`; whatever was playing stops first. */
  readonly play: (id: string, url: string) => void
  /** Stops the audio that is playing. */
  readonly stop: () => void
}

interface Snapshot {
  readonly state: PlaybackState
  readonly activeId: string | null
}
const IDLE: Snapshot = { state: 'idle', activeId: null }

/**
 * One audio element at a time for a whole list (spec 016, FR-012): starting an item stops the one playing, the end of a
 * file returns to idle, and a file that can't be played (404, undecodable, blocked) is reported as an error for that
 * item. The audio stops when the component unmounts.
 */
export function useAudioPlayback(): AudioPlayback {
  const current = useRef<HTMLAudioElement | null>(null)
  const [snapshot, setSnapshot] = useState<Snapshot>(IDLE)

  const release = useCallback(() => {
    const audio = current.current
    current.current = null
    if (audio) {
      audio.onended = null
      audio.onerror = null
      audio.pause()
    }
  }, [])

  const stop = useCallback(() => {
    release()
    setSnapshot(IDLE)
  }, [release])

  const play = useCallback(
    (id: string, url: string) => {
      release()
      const audio = new Audio(url)
      current.current = audio
      const fail = () => {
        if (current.current !== audio) return
        current.current = null
        setSnapshot({ state: 'error', activeId: id })
      }
      audio.onended = () => {
        if (current.current !== audio) return
        current.current = null
        setSnapshot(IDLE)
      }
      audio.onerror = fail
      setSnapshot({ state: 'playing', activeId: id })
      // jsdom and some browsers return nothing from `play()`.
      const started: unknown = audio.play()
      if (started instanceof Promise) started.catch(fail)
    },
    [release],
  )

  useEffect(() => release, [release])

  return { state: snapshot.state, activeId: snapshot.activeId, play, stop }
}
