import type { ComponentProps, ReactNode } from 'react'

import type { AssignableReviewer } from '@/shared/api'
import { Dialog, DialogContent } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'

/** What the new and the change form share (Git Issue 62). */

/** A dialog around a form. While it saves nothing closes it, so its answer is always seen. */
export function FormDialog({ saving, onClose, children }: { readonly saving: boolean; readonly onClose: () => void; readonly children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent showCloseButton={!saving}>{children}</DialogContent>
    </Dialog>
  )
}

interface FormFieldProps {
  readonly id: string
  readonly label: string
  readonly hint?: string | undefined
  readonly problem: string | null
  /** The control, given what ties it to its hint and its problem. */
  readonly children: (aria: { readonly id: string; readonly 'aria-invalid'?: true; readonly 'aria-describedby'?: string }) => ReactNode
}

/** A label, its control, a hint, and what is wrong with it. */
export function FormField({ id, label, hint, problem, children }: FormFieldProps) {
  const described = [...(problem === null ? [] : [`${id}-problem`]), ...(hint === undefined ? [] : [`${id}-hint`])].join(' ')
  return (
    <Field>
      <Label htmlFor={id}>{label}</Label>
      {children({ id, ...(problem === null ? {} : { 'aria-invalid': true }), ...(described === '' ? {} : { 'aria-describedby': described }) })}
      {problem === null ? null : <ErrorText id={`${id}-problem`}>{problem}</ErrorText>}
      {hint === undefined ? null : <Muted id={`${id}-hint`}>{hint}</Muted>}
    </Field>
  )
}

/** Today in UTC, where a due day ends. */
const today = () => new Date().toISOString().slice(0, 10)

export function DueField({ value, onChange, ...field }: { readonly value: string; readonly onChange: (day: string) => void } & Pick<FormFieldProps, 'id' | 'problem'>) {
  return (
    <FormField label="Due date" {...field}>
      {(aria) => <Input {...aria} type="date" required min={today()} value={value} onChange={(e) => onChange(e.target.value)} />}
    </FormField>
  )
}

export function ReviewerField({
  people,
  current,
  value,
  onChange,
  ...field
}: {
  readonly people: readonly AssignableReviewer[]
  /** The reviewer the assignment has; listed also when they can no longer be assigned. */
  readonly current?: AssignableReviewer | null
} & Pick<FormFieldProps, 'id' | 'problem'> &
  Required<Pick<ComponentProps<'select'>, 'onChange'>> & { readonly value: string }) {
  const gone = current && !people.some((p) => p.id === current.id) ? current : null
  return (
    <FormField label="Reviewer" hint="An admin or editor who reads the language well. The CMS sends no message, so tell them." {...field}>
      {(aria) => (
        <NativeSelect {...aria} required value={value} onChange={onChange}>
          <option value="">Choose a reviewer</option>
          {gone ? <option value={gone.id}>{`${gone.email} (can no longer review)`}</option> : null}
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.email}
            </option>
          ))}
        </NativeSelect>
      )}
    </FormField>
  )
}
