import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useState } from 'react'

import type { ScalarValue } from '@/shared/api'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'

/**
 * Small controls of the node editor (spec 013, US1 scenario 2). Empty means "not set": the option is removed from the
 * node, never stored as an empty string or zero.
 */

function valid(text: string, integer: boolean): boolean {
  if (text.trim() === '') return true
  const n = Number(text)
  return Number.isFinite(n) && (!integer || Number.isInteger(n))
}

/** A number setting; text that is not a number yet stays a draft (with a hint) until it is one. */
export function NumberField({
  label,
  value,
  integer = false,
  onChange,
}: {
  readonly label: string
  readonly value: number | undefined
  readonly integer?: boolean
  readonly onChange: (value: number | undefined) => void
}) {
  const id = useId()
  const shown = value === undefined ? '' : String(value)
  // What the admin typed, while it differs from the stored number ("1." for 1, "-" for nothing yet). `for` is the
  // stored value it belongs to, so an edit elsewhere drops it.
  const [draft, setDraft] = useState<{ readonly text: string; readonly for: string } | null>(null)
  const text = draft !== null && draft.for === shown ? draft.text : shown
  const invalid = !valid(text, integer)
  return (
    <Field>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode={integer ? 'numeric' : 'decimal'}
        value={text}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        onChange={(event) => {
          const next = event.target.value
          if (valid(next, integer)) {
            const n = next.trim() === '' ? undefined : Number(next)
            setDraft({ text: next, for: n === undefined ? '' : String(n) })
            onChange(n)
          } else setDraft({ text: next, for: shown })
        }}
      />
      {invalid ? <ErrorText id={`${id}-error`}>{integer ? 'Enter a whole number.' : 'Enter a number.'}</ErrorText> : null}
    </Field>
  )
}

/** A text setting; empty removes it. */
export function TextField({
  label,
  value,
  hint,
  onChange,
}: {
  readonly label: string
  readonly value: string | undefined
  readonly hint?: string
  readonly onChange: (value: string | undefined) => void
}) {
  const id = useId()
  return (
    <Field>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value ?? ''} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(event) => onChange(event.target.value === '' ? undefined : event.target.value)} />
      {hint ? (
        <Typography id={`${id}-hint`} variant="caption" color="textSecondary">
          {hint}
        </Typography>
      ) : null}
    </Field>
  )
}

/** A group of checkboxes over a fixed list; `atLeastOne` keeps the last one checked (and says why). */
export function Checks<T extends string>({
  legend,
  options,
  labels,
  value,
  atLeastOne = false,
  onChange,
}: {
  readonly legend: string
  readonly options: readonly T[]
  readonly labels: Readonly<Record<T, string>>
  readonly value: readonly T[]
  readonly atLeastOne?: boolean
  readonly onChange: (value: T[]) => void
}) {
  return (
    <Stack component="fieldset" sx={{ border: 0, m: 0, p: 0, gap: 0.25 }}>
      <Typography component="legend" variant="caption" sx={{ fontWeight: 500, color: 'text.secondary', p: 0 }}>
        {legend}
      </Typography>
      {options.map((option) => {
        const checked = value.includes(option)
        const locked = atLeastOne && checked && value.length === 1
        return (
          <FormControlLabel
            key={option}
            sx={{ m: 0 }}
            control={
              <Checkbox
                size="small"
                checked={checked}
                disabled={locked}
                onChange={(event) => onChange(options.filter((o) => (o === option ? event.target.checked : value.includes(o))))}
              />
            }
            label={labels[option]}
          />
        )
      })}
    </Stack>
  )
}

type ScalarKind = 'string' | 'number' | 'boolean'
const kindOf = (value: ScalarValue): ScalarKind => (typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'string')

/** One value of a choice list or a union default, with its JSON type kept (an enum of numbers stays numbers). */
export function ScalarInput({
  label,
  value,
  onChange,
}: {
  readonly label: string
  readonly value: ScalarValue
  readonly onChange: (value: ScalarValue) => void
}) {
  const id = useId()
  const kind = kindOf(value)
  return (
    <Stack direction="row" sx={{ gap: 1, alignItems: 'flex-end' }}>
      <Stack sx={{ flex: 1, minWidth: 0 }}>
        {kind === 'boolean' ? (
          <Field>
            <Label htmlFor={id}>{label}</Label>
            <NativeSelect id={id} value={String(value)} onChange={(event) => onChange(event.target.value === 'true')}>
              <option value="true">Yes (true)</option>
              <option value="false">No (false)</option>
            </NativeSelect>
          </Field>
        ) : kind === 'number' ? (
          <NumberField label={label} value={typeof value === 'number' ? value : undefined} onChange={(n) => onChange(n ?? 0)} />
        ) : (
          <Field>
            <Label htmlFor={id}>{label}</Label>
            <Input id={id} value={String(value)} onChange={(event) => onChange(event.target.value)} />
          </Field>
        )}
      </Stack>
      <Field>
        <Label htmlFor={`${id}-kind`}>Kind</Label>
        <NativeSelect
          id={`${id}-kind`}
          compact
          aria-label={`Kind of ${label}`}
          value={kind}
          onChange={(event) => {
            const next = event.target.value
            if (next === 'number') onChange(typeof value === 'number' ? value : Number.isFinite(Number(value)) ? Number(value) : 0)
            else if (next === 'boolean') onChange(value === true || value === 'true')
            else onChange(String(value))
          }}
        >
          <option value="string">Text</option>
          <option value="number">Number</option>
          <option value="boolean">Yes / no</option>
        </NativeSelect>
      </Field>
    </Stack>
  )
}
