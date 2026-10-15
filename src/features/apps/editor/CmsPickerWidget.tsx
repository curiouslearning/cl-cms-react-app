import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import FormHelperText from '@mui/material/FormHelperText'
import IconButton from '@mui/material/IconButton'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { ariaDescribedByIds, getTemplate, labelValue, type WidgetProps } from '@rjsf/utils'
import { createElement, useId, useState } from 'react'

import { errorMessage } from '@/shared/api'
import { playAudio } from '@/shared/lib/media'

import { cmsSourcesOf, matchOptions, type CmsSource, type PickerOption } from '../model/cmsSources'
import { useCmsOptions } from './cmsOptionsContext'

const NO_OPTIONS: readonly PickerOption[] = []

/** The field's value as text (rjsf passes `undefined` for an empty field). */
function asText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

const optionValue = (option: PickerOption | string) => (typeof option === 'string' ? option : option.value)

/** rjsf's own text input (the theme's `BaseInputTemplate`, a stable registry entry), as rjsf's `TextWidget` renders it. */
function PlainText(props: WidgetProps) {
  return createElement(getTemplate('BaseInputTemplate', props.registry, props.options), props)
}

interface PickerProps extends WidgetProps {
  readonly sources: readonly CmsSource[]
}

/**
 * A field annotated with `x-cms-source` (spec 009, research R1, R3): a combobox that offers the content language's CMS
 * values, grouped by source, and accepts any text. The input's text is the field's value (every keystroke writes it,
 * like a text field); choosing an option writes its value. A value the language doesn't have is flagged, never blocked.
 */
function Picker({ id, label, hideLabel, required, disabled, readonly, autofocus, value, onChange, onBlur, onFocus, options, rawErrors = [], sources }: PickerProps) {
  const state = useCmsOptions()
  const groupId = useId()
  const [playProblem, setPlayProblem] = useState<string | null>(null)
  const audio = sources.includes('audio')
  const text = asText(value)
  const ready = state.status === 'ready'
  // The same array for every field with these sources (research R2): nothing is built per field.
  const list = ready ? state.catalog.options(sources) : NO_OPTIONS
  const match = ready && text ? state.catalog.find(sources, text) : undefined
  const notInCms = ready && text !== '' && match === undefined
  const hintId = `${id}__cms`
  const write = (next: string) => {
    setPlayProblem(null)
    onChange(next === '' ? options.emptyValue : next)
  }
  // A CMS recording plays from the CMS's own address (it also works in mock mode); any other value plays as it is (R5).
  const play = async (url: string) => {
    setPlayProblem(null)
    try {
      await playAudio(url)
    } catch (error) {
      setPlayProblem(`Couldn't play the recording: ${errorMessage(error)}`)
    }
  }
  // Under an audio field: which CMS recording the link is (the input shows the link that is written).
  const fromCms = audio && match ? `From CMS: ${match.label}` : null
  const hint = notInCms ? 'Not in CMS' : fromCms
  const fieldLabel = labelValue(label || undefined, hideLabel, undefined)

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5 }}>
        <Autocomplete<PickerOption, false, false, true>
          sx={{ flex: 1, minWidth: 0 }}
          id={id}
          // The open list stays inside the page's landmarks (axe `region`, QA round 1): the popup renders after the
          // field instead of at the end of <body>. Checked in a real browser: no ancestor clips it (T014).
          disablePortal
          freeSolo
          options={list}
          value={text || null}
          inputValue={text}
          disabled={disabled || readonly}
          groupBy={(option) => option.group}
          getOptionLabel={optionValue}
          getOptionKey={(option) => (typeof option === 'string' ? option : `${option.group}:${option.value}`)}
          isOptionEqualToValue={(option, selected) => option.value === optionValue(selected)}
          filterOptions={(all, { inputValue }) => [...matchOptions(all, inputValue)]}
          onInputChange={(_, next, reason) => {
            // `reset` follows a choice or a new value: the value is already written.
            if (reason === 'input' || reason === 'clear') write(next)
          }}
          onChange={(_, next) => write(next === null ? '' : optionValue(next))}
          onBlur={() => onBlur(id, text)}
          onFocus={() => onFocus(id, text)}
          renderGroup={(params) => {
            // A labelled ARIA group of options inside the listbox (axe: a listbox holds options or groups only).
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
          renderOption={({ key, ...props }, option) => {
            const preview = option.previewUrl
            return (
              <li key={key} {...props}>
                {preview === null ? null : (
                  // Mouse-only preview: an option may not contain focusable content (axe nested-interactive), so this is
                  // decorative to assistive technology; the field's Play button plays the chosen recording (R5).
                  <Box
                    component="span"
                    aria-hidden="true"
                    title={`Play ${option.label}`}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                    }}
                    onClick={(event) => {
                      event.stopPropagation()
                      void play(preview)
                    }}
                    sx={{ display: 'inline-flex', mr: 1, color: 'primary.main', cursor: 'pointer' }}
                  >
                    <PlayArrowIcon fontSize="small" />
                  </Box>
                )}
                {option.label}
              </li>
            )
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              label={fieldLabel}
              required={required}
              autoFocus={autofocus}
              error={rawErrors.length > 0}
              slotProps={{
                ...params.slotProps,
                htmlInput: {
                  ...params.slotProps.htmlInput,
                  'aria-describedby': `${ariaDescribedByIds(id)}${hint ? ` ${hintId}` : ''}`,
                },
              }}
            />
          )}
        />
        {audio ? (
          <IconButton
            aria-label={`Play ${typeof fieldLabel === 'string' && fieldLabel ? fieldLabel : 'recording'}`}
            disabled={text === ''}
            onClick={() => void play(match?.previewUrl ?? text)}
            sx={{ mt: 1 }}
          >
            <PlayArrowIcon />
          </IconButton>
        ) : null}
      </Box>
      {hint ? <FormHelperText id={hintId}>{hint}</FormHelperText> : null}
      {playProblem ? (
        <FormHelperText role="alert" error>
          {playProblem}
        </FormHelperText>
      ) : null}
    </Box>
  )
}

/**
 * rjsf's `TextWidget` for every string field of the content form (research R1): a picker when the schema annotates the
 * field with a known `x-cms-source`, the CMS's options are in play and the field is editable; rjsf's own text input
 * otherwise.
 */
export function CmsPickerWidget(props: WidgetProps) {
  const sources = cmsSourcesOf(props.schema)
  const state = useCmsOptions()
  // Contributors (read-only) see the value as plain text, not a picker (US3).
  if (sources.length === 0 || state.status === 'off' || props.readonly || props.disabled) return <PlainText {...props} />
  return <Picker {...props} sources={sources} />
}
