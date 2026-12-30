import Box from '@mui/material/Box'
import { useCallback, useEffect, useId, useState } from 'react'

import { Button } from '@/shared/ui/button'
import { ErrorText, Field, Muted, Row } from '@/shared/ui/layout'

import type { Recorder } from './useRecorder'

/**
 * Recording in the upload dialog (Git Issue 41): one button that is "Record", "Stop" and "Record again" in turn, so the
 * keyboard's focus stays on it, and the recording to listen to. Each change is announced; the running time is only shown.
 */
export function RecordField({ recorder, disabled }: { readonly recorder: Recorder; readonly disabled: boolean }) {
  const id = useId()
  const { state, take, problem, unavailable } = recorder
  const off = disabled || state === 'asking'
  return (
    <Box role="group" aria-labelledby={id}>
      <Field>
        <Muted id={id}>Or record it with the microphone</Muted>
        {unavailable ? (
          <Muted>{unavailable}</Muted>
        ) : (
          <Row>
            <Button
              type="button"
              variant="outline"
              aria-disabled={off || undefined}
              onClick={() => {
                if (off) return
                if (state === 'recording') recorder.stop()
                else void recorder.start()
              }}
            >
              {state === 'recording' ? 'Stop' : take ? 'Record again' : 'Record'}
            </Button>
            {/* Always there and only its text changes, so a screen reader announces it. */}
            <Muted>
              <span role="status">{said(recorder)}</span>
            </Muted>
            {state === 'recording' ? <Elapsed /> : null}
          </Row>
        )}
        {problem ? <ErrorText>{problem}</ErrorText> : null}
        {take && state !== 'recording' ? <Player file={take.file} /> : null}
      </Field>
    </Box>
  )
}

function said({ state, take, problem }: Recorder): string | null {
  if (state === 'asking') return 'Waiting for the microphone. Allow it if the browser asks.'
  if (state === 'recording') return 'Recording…'
  // What went wrong is said on its own, also while an earlier recording is kept.
  if (!take || problem) return null
  return take.full ? 'Stopped at the 5 MB limit. Listen to it, then upload it.' : 'Recorded. Listen to it, then upload it.'
}

function Elapsed() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const began = Date.now()
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - began) / 1000)), 500)
    return () => clearInterval(timer)
  }, [])
  return <Muted>{`${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`}</Muted>
}

/** The browser's own controls play, pause and replay the recording, by keyboard too. */
function Player({ file }: { readonly file: File }) {
  // Kept from render to render, so what plays goes on while the note is typed.
  const attach = useCallback(
    (audio: HTMLAudioElement) => {
      const url = URL.createObjectURL(file)
      audio.src = url
      return () => URL.revokeObjectURL(url)
    },
    [file],
  )
  return <Box component="audio" controls ref={attach} aria-label="Your recording" sx={{ width: '100%' }} />
}
