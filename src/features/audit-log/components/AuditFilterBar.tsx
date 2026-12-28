import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useId, useRef, useState, type Ref } from 'react'

import type { AllowedUser } from '@/shared/api'
import { FilterBar } from '@/shared/ui/filter-bar'
import { Input } from '@/shared/ui/input'
import { NativeSelect } from '@/shared/ui/native-select'

import { isDay, type AuditView } from '../model/auditParams'
import { RECORD_TYPES } from '../model/entryText'

export type AuditFilterChange = Partial<Pick<AuditView, 'person' | 'record' | 'from' | 'to'>>

export interface AuditFilterBarProps {
  /** The filter group, which takes focus when a button that changed the view goes away. */
  readonly groupRef: Ref<HTMLDivElement>
  readonly view: AuditView
  /** Everyone, deactivated people included: what they did stays in the log. */
  readonly people: readonly AllowedUser[]
  readonly onChange: (change: AuditFilterChange) => void
  /** "Showing X of N · Page p of q"; `null` before the first page. */
  readonly summary: string | null
}

/** The filters above the entries (Git Issue 171): person, kind of record, first and last day. */
export function AuditFilterBar({ groupRef, view, people, onChange, summary }: AuditFilterBarProps) {
  return (
    <FilterBar groupRef={groupRef} summary={summary === null ? null : <span role="status">{summary}</span>}>
      <NativeSelect compact aria-label="Person" value={view.person ?? ''} onChange={(e) => onChange({ person: e.target.value || null })}>
        <option value="">Anyone</option>
        {people.map((user) => (
          <option key={user.id} value={user.id}>
            {user.status === 'active' ? user.email : `${user.email} (deactivated)`}
          </option>
        ))}
        {view.person !== null && !people.some((u) => u.id === view.person) ? <option value={view.person}>{view.person}</option> : null}
      </NativeSelect>
      <NativeSelect compact aria-label="Kind of record" value={view.record ?? ''} onChange={(e) => onChange({ record: RECORD_TYPES.find((r) => r.id === e.target.value)?.id ?? null })}>
        <option value="">Any kind of record</option>
        {RECORD_TYPES.map(({ id, label }) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </NativeSelect>
      <DayField label="From" value={view.from} onChange={(from) => onChange({ from })} />
      <DayField label="To" value={view.to} onChange={(to) => onChange({ to })} />
    </FilterBar>
  )
}

/** A day. It keeps what is being typed and reports a whole day, or none, only; left unfinished, it shows the day in use again. */
function DayField({ label, value, onChange }: { readonly label: string; readonly value: string | null; readonly onChange: (day: string | null) => void }) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(value ?? '')
  // The address changed elsewhere (Clear filters, Back): show it. Adjusted while rendering, not in an effect.
  const [shown, setShown] = useState(value)
  if (value !== shown) {
    setShown(value)
    setText(value ?? '')
  }
  return (
    <Stack
      direction="row"
      sx={{ alignItems: 'center', gap: 0.75 }}
      // Here, not on the `Input`: MUI drops a blur handler given to its inner `<input>`.
      onBlur={() => {
        setText(value ?? '')
        // A day with a part missing has the value '', so React sees no change: the field is reset by hand.
        if (input.current) input.current.value = value ?? ''
      }}
    >
      <Box component="label" htmlFor={id} sx={{ typography: 'body2', color: 'text.secondary' }}>
        {label}
      </Box>
      <Input
        ref={input}
        id={id}
        type="date"
        value={text}
        onChange={(e) => {
          const next = e.target.value
          setText(next)
          if (next === '') onChange(null)
          else if (isDay(next)) onChange(next)
        }}
      />
    </Stack>
  )
}
