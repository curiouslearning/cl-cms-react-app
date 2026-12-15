import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import CloseIcon from '@mui/icons-material/Close'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef, useState } from 'react'

import type { Grapheme } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import { LoadFailure } from '@/shared/ui/load-failure'
import { Field, Muted, Row } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
import { Notice } from '@/shared/ui/notice'

import { autoFill, move, optionLabel, preview, removeAt, spells, type SegmentOption } from '../model/segments'

export interface SegmentBuilderProps {
  readonly text: string
  readonly segments: readonly SegmentOption[]
  /** Every sound of the language, as `soundOptions` lists them. */
  readonly options: readonly SegmentOption[]
  /** The language's graphemes, for auto-fill. */
  readonly graphemes: readonly Grapheme[]
  readonly editable: boolean
  /** The language's graphemes couldn't be loaded: no sounds to offer, a retry instead (T026). */
  readonly failure?: GraphemesFailure | null
  readonly onChange: (segments: readonly SegmentOption[]) => void
}

export interface GraphemesFailure {
  readonly message: string
  readonly retry: () => void
}

type Action = 'earlier' | 'later' | 'remove'
interface FocusRequest {
  readonly index: number
  readonly action: Action | 'add'
}

const quoteAll = (chars: readonly string[]) => chars.map((c) => `"${c}"`).join(', ')

/**
 * Builds a word from the language's grapheme sounds (spec 007, US4, research R8): an ordered list of chips, each
 * movable and removable with buttons (no drag and drop), a sound picker to append one, "Auto-fill from text", and a
 * non-blocking notice when the segments don't spell the word. Focus follows the chip a button acted on.
 */
export function SegmentBuilder({ text, segments, options, graphemes, editable, failure = null, onChange }: SegmentBuilderProps) {
  const id = useId()
  const [picked, setPicked] = useState('')
  const [message, setMessage] = useState('')
  // Where focus goes once the list re-renders after a button changed it; a ref, read in the effect after that render.
  const focusRequest = useRef<FocusRequest | null>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const addSelect = useRef<HTMLSelectElement>(null)
  const fillButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const request = focusRequest.current
    if (!request) return
    focusRequest.current = null
    // With no chip left: the sound picker, or "Auto-fill from text" when the language has no sounds (T024).
    const target =
      request.action === 'add' ? (addSelect.current ?? fillButton.current) : buttons.current.get(`${String(request.index)}:${request.action}`)
    target?.focus()
  })

  const choice = options.some((o) => o.soundId === picked) ? picked : (options[0]?.soundId ?? '')
  const name = (index: number, option: SegmentOption) => `segment ${String(index + 1)}, ${optionLabel(option)}`

  const act = (index: number, action: Action) => {
    switch (action) {
      case 'earlier':
      case 'later': {
        const delta = action === 'earlier' ? -1 : 1
        const next = move(segments, index, delta)
        if (next === segments) return
        focusRequest.current = { index: index + delta, action }
        onChange(next)
        return
      }
      case 'remove': {
        const next = removeAt(segments, index)
        focusRequest.current = next.length === 0 ? { index: 0, action: 'add' } : { index: Math.min(index, next.length - 1), action: 'remove' }
        onChange(next)
        return
      }
      default: {
        const exhaustive: never = action
        return exhaustive
      }
    }
  }

  const add = () => {
    const option = options.find((o) => o.soundId === choice)
    if (!option) return
    onChange([...segments, option])
    setMessage(`Added ${optionLabel(option)}.`)
  }

  const fill = () => {
    if (!text.trim()) {
      setMessage('Type the word first, then auto-fill its segments.')
      return
    }
    const result = autoFill(text, graphemes)
    if (result.segments.length === 0) {
      // Nothing matched: keep what the author built rather than wiping it (QA round 1, T021).
      setMessage(`No grapheme with a sound matches ${quoteAll(result.unmatched)}. The segments are unchanged.`)
      return
    }
    onChange(result.segments)
    const filled = `Auto-filled ${String(result.segments.length)} segment${result.segments.length === 1 ? '' : 's'}.`
    setMessage(result.unmatched.length ? `${filled} No grapheme with a sound matches ${quoteAll(result.unmatched)}.` : filled)
  }

  const ref = (index: number, action: Action) => (element: HTMLButtonElement | null) => {
    const key = `${String(index)}:${action}`
    if (element) buttons.current.set(key, element)
    else buttons.current.delete(key)
  }

  const misspelt = text.trim() !== '' && !spells(text, segments)

  return (
    <Box component="fieldset" sx={{ border: 0, m: 0, p: 0, minWidth: 0, display: 'grid', gap: 1.25 }}>
      <Typography component="legend" variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
        Segments
      </Typography>
      {segments.length === 0 ? (
        <Muted>No segments yet.</Muted>
      ) : (
        <Box component="ol" aria-label="Segments" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {segments.map((segment, index) => (
            <Box
              component="li"
              // Segments may repeat a sound ("d·a·d"), so the position is the identity.
              key={index}
              aria-label={name(index, segment)}
              sx={{ display: 'flex', alignItems: 'center', gap: 0.25, border: 1, borderColor: 'divider', borderRadius: 4, pl: 1.5, pr: editable ? 0.5 : 1.5, py: 0.25 }}
            >
              <Box component="span" sx={{ fontWeight: 600 }}>
                {segment.graphemeText}
              </Box>
              <Box component="span" sx={{ color: 'text.secondary', mx: 0.5 }}>
                ({segment.phonemeLabel})
              </Box>
              {editable ? (
                <>
                  <IconButton
                    size="small"
                    ref={ref(index, 'earlier')}
                    aria-label={`Move ${name(index, segment)} earlier`}
                    aria-disabled={index === 0 || undefined}
                    onClick={() => act(index, 'earlier')}
                  >
                    <ArrowBackIcon fontSize="inherit" />
                  </IconButton>
                  <IconButton
                    size="small"
                    ref={ref(index, 'later')}
                    aria-label={`Move ${name(index, segment)} later`}
                    aria-disabled={index === segments.length - 1 || undefined}
                    onClick={() => act(index, 'later')}
                  >
                    <ArrowForwardIcon fontSize="inherit" />
                  </IconButton>
                  <IconButton size="small" ref={ref(index, 'remove')} aria-label={`Remove ${name(index, segment)}`} onClick={() => act(index, 'remove')}>
                    <CloseIcon fontSize="inherit" />
                  </IconButton>
                </>
              ) : null}
            </Box>
          ))}
        </Box>
      )}
      {segments.length > 0 ? <Muted>Preview: {preview(segments)}</Muted> : null}
      {misspelt ? (
        <Notice tone="info" role="note">
          The segments spell "{segments.map((s) => s.graphemeText).join('')}", not "{text.trim()}". You can still save.
        </Notice>
      ) : null}
      {failure ? (
        <LoadFailure
          message={`Couldn't load the language's graphemes, so the segments can't be changed: ${failure.message}`}
          onRetry={failure.retry}
          retryLabel="Try again to load the graphemes"
        />
      ) : null}
      {editable ? (
        <Row>
          {options.length ? (
            <>
              <Field>
                <Label htmlFor={`${id}-sound`}>Sound to add</Label>
                <NativeSelect id={`${id}-sound`} ref={addSelect} value={choice} onChange={(e) => setPicked(e.target.value)}>
                  {options.map((o) => (
                    <option key={o.soundId} value={o.soundId}>
                      {optionLabel(o)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Box sx={{ alignSelf: 'flex-end' }}>
                <Button type="button" variant="outline" onClick={add}>
                  Add segment
                </Button>
              </Box>
            </>
          ) : (
            <Muted>This language&apos;s letters have no sounds yet. Add sounds to its letters in the Library first.</Muted>
          )}
          <Box sx={{ alignSelf: 'flex-end' }}>
            <Button type="button" variant="outline" ref={fillButton} onClick={fill}>
              Auto-fill from text
            </Button>
          </Box>
        </Row>
      ) : null}
      <Muted>
        <span role="status">{message}</span>
      </Muted>
    </Box>
  )
}
