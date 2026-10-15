import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useRef, useState, type FormEvent } from 'react'

import { errorMessage, useApi, type Grapheme, type Sound } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, FieldGrid, Muted, Row } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'

import { phonemeText } from '../model/graphemeRules'

export interface AddSoundFormProps {
  readonly grapheme: Grapheme
  /** Called with the sound the server added. */
  readonly onAdded: (sound: Sound) => void
}

/**
 * Adds a sound to a grapheme (spec 007, US3): pick one of the language's phonemes the grapheme doesn't have yet, or
 * create a phoneme (label required, IPA optional) and add it in one go.
 */
export function AddSoundForm({ grapheme, onAdded }: AddSoundFormProps) {
  const api = useApi()
  const id = useId()
  const phonemes = useAsync(() => api.phonemes.list(grapheme.languageCode), [api, grapheme.languageCode])
  const [picked, setPicked] = useState('')
  const [label, setLabel] = useState('')
  const [ipa, setIpa] = useState('')
  const [labelError, setLabelError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const busy = useRef(false)

  const taken = new Set(grapheme.sounds.map((s) => s.phoneme.id))
  const available = phonemes.status === 'ready' ? phonemes.data.filter((p) => !taken.has(p.id)) : []
  const choice = available.some((p) => p.id === picked) ? picked : (available[0]?.id ?? '')

  const run = async (action: () => Promise<void>) => {
    if (busy.current) return
    busy.current = true
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      busy.current = false
    }
  }

  const addExisting = (event: FormEvent) => {
    event.preventDefault()
    if (!choice) return
    void run(async () => {
      onAdded(await api.graphemes.addSound(grapheme.id, choice))
    })
  }

  const createAndAdd = (event: FormEvent) => {
    event.preventDefault()
    const problem = label.trim() ? null : 'A label is required.'
    setLabelError(problem)
    if (problem) return
    void run(async () => {
      const phoneme = await api.phonemes.create({
        languageCode: grapheme.languageCode,
        label: label.trim(),
        ...(ipa.trim() ? { ipa: ipa.trim() } : {}),
      })
      // The phoneme exists now: clear the fields and select it, so if adding the sound fails, retrying with "Add
      // sound" doesn't try to create it again (a 409) (T023).
      setLabel('')
      setIpa('')
      setPicked(phoneme.id)
      phonemes.reload()
      onAdded(await api.graphemes.addSound(grapheme.id, phoneme.id))
    })
  }

  return (
    <Box sx={{ display: 'grid', gap: 1.5, borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
      <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 600 }}>
        Add a sound
      </Typography>
      {phonemes.status === 'ready' ? (
        available.length ? (
          <Stack component="form" aria-label="Add an existing phoneme" onSubmit={addExisting} direction="row" sx={{ flexWrap: 'wrap', alignItems: 'flex-end', gap: 1 }}>
            <Field>
              <Label htmlFor={`${id}-phoneme`}>Phoneme</Label>
              <NativeSelect id={`${id}-phoneme`} value={choice} onChange={(e) => setPicked(e.target.value)}>
                {available.map((p) => (
                  <option key={p.id} value={p.id}>
                    {phonemeText(p)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Button type="submit" variant="outline">
              Add sound
            </Button>
          </Stack>
        ) : (
          <Muted>Every phoneme of this language is already a sound of "{grapheme.text}". Create a new one below.</Muted>
        )
      ) : (
        phonemes.status === 'error' ? (
          <LoadFailure
            message={`Couldn't load the phonemes: ${errorMessage(phonemes.error)}`}
            onRetry={phonemes.reload}
            retryLabel="Try again to load the phonemes"
          />
        ) : (
          <LoadState />
        )
      )}
      <Stack component="form" aria-label="Create a phoneme" noValidate onSubmit={createAndAdd} sx={{ gap: 1 }}>
        <FieldGrid>
          <Field>
            <Label htmlFor={`${id}-label`}>New phoneme label</Label>
            <Input
              id={`${id}-label`}
              value={label}
              placeholder="/k/"
              onChange={(e) => setLabel(e.target.value)}
              aria-invalid={labelError ? true : undefined}
              aria-describedby={labelError ? `${id}-label-error` : undefined}
              autoComplete="off"
            />
            {labelError ? <ErrorText id={`${id}-label-error`}>{labelError}</ErrorText> : null}
          </Field>
          <Field>
            <Label htmlFor={`${id}-ipa`}>IPA (optional)</Label>
            <Input id={`${id}-ipa`} value={ipa} placeholder="k" onChange={(e) => setIpa(e.target.value)} autoComplete="off" />
          </Field>
        </FieldGrid>
        <Row>
          <Button type="submit" variant="outline">
            Create phoneme and add
          </Button>
        </Row>
      </Stack>
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Box>
  )
}
