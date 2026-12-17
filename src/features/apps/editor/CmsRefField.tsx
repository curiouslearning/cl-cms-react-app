import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import FormHelperText from '@mui/material/FormHelperText'
import IconButton from '@mui/material/IconButton'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { getDefaultRegistry } from '@rjsf/core'
import { ariaDescribedByIds, type FieldProps } from '@rjsf/utils'
import { useId, useState } from 'react'

import { errorMessage, type ReferenceKind } from '@/shared/api'
import { playAudio } from '@/shared/lib/media'

import { asReference, matchRefOptions, refKindsOf, type RefOption } from '../model/cmsRefs'
import { useCmsOptions } from './cmsOptionsContext'

const NO_OPTIONS: readonly RefOption[] = []
const KIND_WORDS: Readonly<Record<ReferenceKind, string>> = { grapheme: 'grapheme', word: 'word', sound: 'sound', syllable: 'syllable', sentence: 'sentence' }
/** rjsf's own object field, for every object that is not a reference (always in rjsf's default registry). */
const DefaultObjectField = getDefaultRegistry().fields['ObjectField']

interface RefFieldProps extends FieldProps {
  readonly kinds: readonly ReferenceKind[]
}

/**
 * A strict reference (spec 013, US5 scenarios 1–5; contract §10): one picker over the content language's items of the
 * field's kinds (graphemes, words, sounds, and since Git Issue 114 syllables and sentences), grouped, writing
 * `{ type, id }`. Typing filters; text that matches nothing is never kept. A stored reference the language doesn't
 * have shows as unknown and is flagged. A chosen sound, word, syllable or sentence with a recording plays.
 */
export function CmsRefField({ fieldPathId, schema, name, formData, onChange, required, readonly, disabled, errorSchema, rawErrors, kinds }: RefFieldProps) {
  const state = useCmsOptions()
  const groupId = useId()
  const [typed, setTyped] = useState<string | null>(null)
  const [playProblem, setPlayProblem] = useState<string | null>(null)
  const id = fieldPathId.$id
  const ready = state.status === 'ready'
  const list = ready ? state.catalog.references(kinds) : NO_OPTIONS
  const value = asReference(formData)
  const chosen = value && ready ? (state.catalog.findReference(value) ?? null) : null
  const unknown = value !== null && ready && chosen === null
  const label = typeof schema.title === 'string' && schema.title ? schema.title : name
  // rjsf's field template shows the field's errors (as `${id}__error`); they also mark the input invalid.
  const errors = rawErrors ?? errorSchema?.__errors ?? []
  const describedBy = `${ariaDescribedByIds(id)} ${id}__kinds${unknown ? ` ${id}__unknown` : ''}`
  const kindsText = `Pick a ${kinds.map((k) => KIND_WORDS[k]).join(', ').replace(/, ([^,]*)$/, ' or $1')} of the content’s language.`
  const write = (option: RefOption | null) => {
    setPlayProblem(null)
    onChange(option ? { type: option.type, id: option.id } : undefined, fieldPathId.path)
  }
  const play = async (url: string) => {
    setPlayProblem(null)
    try {
      await playAudio(url)
    } catch (error) {
      setPlayProblem(`Couldn't play the recording: ${errorMessage(error)}`)
    }
  }

  if (readonly) {
    return (
      <Box>
        <Typography variant="caption" color="textSecondary" component="div">
          {label}
        </Typography>
        <Typography id={id} variant="body2">
          {value === null ? 'Not set' : chosen ? chosen.label : `Unknown ${KIND_WORDS[value.type]} ${value.id}`}
        </Typography>
      </Box>
    )
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5 }}>
        <Autocomplete<RefOption, false, false, false>
          sx={{ flex: 1, minWidth: 0 }}
          id={id}
          // As the x-cms-source picker: the popup stays inside the page's landmarks (axe `region`).
          disablePortal
          options={list}
          value={chosen}
          inputValue={typed ?? chosen?.label ?? ''}
          disabled={disabled || !ready}
          groupBy={(option) => option.group}
          getOptionLabel={(option) => option.label}
          getOptionKey={(option) => `${option.type}:${option.id}`}
          isOptionEqualToValue={(option, selected) => option.type === selected.type && option.id === selected.id}
          filterOptions={(all, { inputValue }) => [...matchRefOptions(all, inputValue)]}
          // Leaving the field drops text that chose nothing: the previous value stays (scenario 2).
          onBlur={() => setTyped(null)}
          onInputChange={(_, next, reason) => {
            if (reason === 'input') setTyped(next)
            if (reason === 'clear') {
              setTyped(null)
              write(null)
            }
          }}
          onChange={(_, next) => {
            setTyped(null)
            write(next)
          }}
          renderGroup={(params) => {
            const headerId = `${groupId}-${String(params.key)}`
            return (
              <li key={params.key} role="presentation">
                <Box role="group" aria-labelledby={headerId}>
                  <Typography id={headerId} component="div" variant="caption" sx={{ display: 'block', px: 2, pt: 1, fontWeight: 600, color: 'text.secondary' }}>
                    {params.group}
                  </Typography>
                  <Box component="ul" role="presentation" sx={{ p: 0 }}>
                    {params.children}
                  </Box>
                </Box>
              </li>
            )
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              label={label}
              required={required}
              error={unknown || errors.length > 0}
              slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, 'aria-describedby': describedBy } }}
            />
          )}
        />
        {chosen?.previewUrl ? (
          <IconButton aria-label={`Play ${chosen.label}`} onClick={() => void play(chosen.previewUrl ?? '')} sx={{ mt: 1 }}>
            <PlayArrowIcon />
          </IconButton>
        ) : null}
      </Box>
      <FormHelperText id={`${id}__kinds`}>{kindsText}</FormHelperText>
      {unknown && value ? (
        <FormHelperText id={`${id}__unknown`} error>
          Unknown {KIND_WORDS[value.type]} {value.id}: the content’s language has no such item. Choose another.
        </FormHelperText>
      ) : null}
      {playProblem ? (
        <FormHelperText role="alert" error>
          {playProblem}
        </FormHelperText>
      ) : null}
    </Box>
  )
}

/**
 * The content form's `ObjectField` (research R7): a reference picker for a schema with `x-cms-ref` of known kinds,
 * rjsf's own object form otherwise.
 */
export function CmsObjectField(props: FieldProps) {
  const kinds = refKindsOf(props.schema)
  if (kinds.length) return <CmsRefField {...props} kinds={kinds} />
  return DefaultObjectField ? <DefaultObjectField {...props} /> : null
}
