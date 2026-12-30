import { useCallback, useEffect, useRef, useState } from 'react'

import { checkFile, MAX_MEDIA_BYTES } from '@/shared/lib/media'

import { recordingFormat, takeFile, whyNoMicrophone } from '../model/recorder'

/** Where a recording is stopped: the last piece, handed over after the stop, still fits in what an upload may be. */
const STOP_AT = MAX_MEDIA_BYTES - 256 * 1024

export interface Take {
  readonly file: File
  /** It was stopped at the size limit, not by the person. */
  readonly full: boolean
}

export interface Recorder {
  readonly state: 'idle' | 'asking' | 'recording'
  /** The last recording that was stopped; it stays until the next one is. */
  readonly take: Take | null
  /** Why the last attempt gave no recording. */
  readonly problem: string | null
  /** Why this browser cannot record at all. */
  readonly unavailable: string | null
  readonly start: () => Promise<void>
  readonly stop: () => void
  /** Forgets the recording, and an attempt under way with it. */
  readonly discard: () => void
}

/** Outside HTTPS and localhost a browser has no `mediaDevices`. */
const canRecord = () => 'mediaDevices' in navigator && 'MediaRecorder' in globalThis

function release(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop()
}

/**
 * Records with the microphone (Git Issue 41). The microphone is in use only while it records: it is let go on stop, and
 * when the component goes away, also when the browser gives it only after that. `onTake` follows each new recording.
 */
export function useRecorder(onTake: () => void): Recorder {
  const [state, setState] = useState<Recorder['state']>('idle')
  const [take, setTake] = useState<Take | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const format = canRecord() ? recordingFormat((type) => MediaRecorder.isTypeSupported(type)) : null
  /** The attempt under way; leaving or choosing a file ends it, so whatever comes after belongs to nobody. */
  const attempt = useRef(0)
  const recording = useRef<{ readonly recorder: MediaRecorder; readonly stream: MediaStream } | null>(null)

  const abandon = useCallback(() => {
    attempt.current += 1
    if (recording.current) release(recording.current.stream)
    recording.current = null
  }, [])
  useEffect(() => abandon, [abandon])

  const start = async () => {
    if (state !== 'idle' || format === null) return
    const mine = (attempt.current += 1)
    const left = () => attempt.current !== mine
    setProblem(null)
    setState('asking')
    let stream: MediaStream | null = null
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (left()) return release(stream)
      record(stream, format, left)
      setState('recording')
    } catch (error) {
      if (stream) release(stream)
      if (left()) return
      setProblem(whyNoMicrophone(error))
      setState('idle')
    }
  }

  const record = (stream: MediaStream, type: string, left: () => boolean) => {
    const recorder = new MediaRecorder(stream, { mimeType: type })
    const parts: Blob[] = []
    let size = 0
    let full = false
    recorder.ondataavailable = ({ data }) => {
      parts.push(data)
      size += data.size
      if (size < STOP_AT || recorder.state !== 'recording') return
      full = true
      recorder.stop()
    }
    // Also when the microphone goes away: the recorder then stops by itself.
    recorder.onstop = () => {
      release(stream)
      if (left()) return
      recording.current = null
      setState('idle')
      const file = takeFile(parts, type)
      const refused = file.size === 0 ? 'Nothing was recorded. Try again, or choose a file.' : checkFile(file, 'audio')
      setProblem(refused)
      if (refused) return
      setTake({ file, full })
      onTake()
    }
    recorder.start(1000)
    recording.current = { recorder, stream }
  }

  const stop = () => {
    const recorder = recording.current?.recorder
    if (recorder?.state === 'recording') recorder.stop()
  }

  return {
    state,
    take,
    problem,
    unavailable: !canRecord()
      ? 'This browser cannot record here. Choose a file.'
      : format === null
        ? 'This browser records only in a format the CMS does not accept. Choose a file, or record in Chrome, Edge or Firefox.'
        : null,
    start,
    stop,
    discard: () => {
      abandon()
      setState('idle')
      setTake(null)
      setProblem(null)
    },
  }
}
